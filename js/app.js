// js/app.js
// Application bootstrap: renders the app shell from state on every change,
// and owns a single delegated event listener that turns data-* attributes
// produced by toolbar.js / board.js / modal.js into ObeyaState calls.
//
// The whole #app subtree is re-rendered (innerHTML) on every state change,
// which keeps this PoC simple (no virtual DOM / diffing). Focus + text
// selection on the currently focused field are restored after each render
// so typing in the search box isn't interrupted.

(function () {
  'use strict';

  const root = document.getElementById('app');
  // Waar je op de vorige weergave was toen je Hulp opende (idee 68).
  let helpReturnScroll = 0;

  // Terug van Hulp naar de weergave waar je was, op dezelfde plek, met de
  // focus op de "?" (knop "← …" of Escape).
  function closeHelp() {
    ObeyaState.closeHelp();
    window.scrollTo(0, helpReturnScroll);
    const knop = root.querySelector('[data-action="open-help"]');
    if (knop) knop.focus({ preventScroll: true });
  }
  const H = ObeyaUI;

  function val(id) {
    const el = document.getElementById(id);
    return el ? el.value : '';
  }

  // Laatste vangnet. Loopt zelfs het opstarten of het tekenen stuk, dan moet er
  // nog steeds een weg terug zijn: zonder werkend scherm is er anders geen knop
  // meer om de lokale data te wissen, en rest alleen browseropslag opruimen.
  function showFatalError(err) {
    console.error(err);
    root.innerHTML = `
      <div class="fatal-error">
        <h1>Kon de Obeya niet tonen</h1>
        <p>${H.escapeHtml(err && err.message ? err.message : String(err))}</p>
        <p>Meestal komt dit door data uit een eerdere sessie in deze browser. Exporteer eerst als je die wilt bewaren; anders kun je hieronder schoon opnieuw beginnen met de voorbeelddata.</p>
        <button class="btn btn--primary" data-action="hard-reset">Lokale data wissen en opnieuw beginnen</button>
      </div>`;
  }

  // Het hele scherm wordt bij elke wijziging opnieuw opgebouwd, dus alles wat
  // de gebruiker had weggescrold raakt zonder dit terug naar nul: een notitie
  // toevoegen onderin een lang detailscherm gooide je terug naar de titel, en
  // een vlag zetten op het bord verloor je plek tussen de kolommen. Elementen
  // worden per selector + volgorde teruggezocht, want de oude knopen bestaan na
  // het hertekenen niet meer.
  const SCROLL_CONTAINERS = ['.board', '.canvas-viewport', '.overlay', '.table-wrap', '.note-list'];

  function captureScroll() {
    const elements = [];
    SCROLL_CONTAINERS.forEach((selector) => {
      root.querySelectorAll(selector).forEach((el, index) => {
        if (el.scrollTop || el.scrollLeft) {
          elements.push({ selector, index, top: el.scrollTop, left: el.scrollLeft });
        }
      });
    });
    return { x: window.scrollX, y: window.scrollY, elements };
  }

  function restoreScroll(position) {
    position.elements.forEach(({ selector, index, top, left }) => {
      const el = root.querySelectorAll(selector)[index];
      if (!el) return;
      el.scrollTop = top;
      el.scrollLeft = left;
    });
    if (window.scrollX !== position.x || window.scrollY !== position.y) {
      window.scrollTo(position.x, position.y);
    }
  }

  // Rollen open en verbonden: de teams in de organisatie ophalen, één keer
  // per bord (bij een fout pas weer met Opnieuw proberen).
  function laadTeamsAlsNodig() {
    const sel = ObeyaState.getSelection();
    if (!sel || sel.type !== 'settings' || !sel.context || sel.context.section !== 'roles' || !ObeyaState.isGitConfigured()) return;
    const gt = ObeyaState.getGithubTeams();
    if (!gt.teams && !gt.loading && !gt.error) ObeyaState.loadGithubTeams();
  }

  // Team en opslag open voor de beheerder, met een GitHub-team: nagaan welk
  // recht de teams op het data-repo hebben (checklist). Eén keer per bord en
  // team; opnieuw met Opnieuw nagaan.
  function laadTeamToegangAlsNodig() {
    const sel = ObeyaState.getSelection();
    if (!sel || sel.type !== 'settings' || !sel.context || sel.context.section !== 'team' || !ObeyaState.isGitConfigured()) return;
    if (ObeyaState.boardSettingsAccess().reason !== 'admin') return;
    const ta = ObeyaState.getTeamAccess();
    if (!ta.forKey && !ta.loading) ObeyaState.loadTeamAccess();
  }

  function render() {
    try {
      laadTeamsAlsNodig();
      laadTeamToegangAlsNodig();
      renderApp();
      // De rondleiding (idee 128): de rand terug op het onderdeel, en de
      // uitnodiging op je eigen bord.
      ObeyaRondleiding.naTekenen();
      syncUrl(false);
      setTimeout(volgVenster, 0);
    } catch (err) {
      showFatalError(err);
    }
  }

  // De terugknop van de telefoon (en Vorige in de browser) sluit een open
  // venster (keuze UX-designer, telefoonvoorstel 4 december 2026): bij het
  // openen komt er een stap in de geschiedenis bij, bij sluiten gaat die weg.
  // Na het tekenen, zodat sluiten en meteen een ander venster openen (zoals
  // na Opslaan) geen stap kost. Zet het sluiten ook het adres (een ander
  // tabblad), dan blijft die stap staan: Vorige gaat dan terug naar het
  // vorige tabblad, zoals je verwacht.
  let vensterStap = false;
  let eigenTerug = false;
  function volgVenster() {
    const open = !!ObeyaState.getSelection();
    if (open && !vensterStap) {
      try { history.pushState({ obeyaVenster: true }, ''); vensterStap = true; } catch (e) { /* geen geschiedenis */ }
    } else if (!open && vensterStap) {
      vensterStap = false;
      if (history.state && history.state.obeyaVenster) { eigenTerug = true; history.back(); }
    }
  }
  window.addEventListener('popstate', () => {
    if (eigenTerug) { eigenTerug = false; return; }
    if (!vensterStap) return;
    vensterStap = false;
    if (ObeyaState.getSelection()) closeModal();
  });

  // Alles buiten het blad (behalve de achtergrond die het sluit) wordt inert;
  // bij het volgende tekenen is dat vanzelf weer weg.
  function maakRestInert(blad) {
    for (let el = blad; el && el !== root; el = el.parentElement) {
      Array.from(el.parentElement.children).forEach((k) => {
        if (k !== el && !k.classList.contains('sheet-backdrop')) k.inert = true;
      });
    }
  }

  // Een blad van de telefoon sluiten, met de focus terug op de knop die het opende.
  function sluitBlad() {
    const naam = ObeyaState.getOpenSheet();
    if (!ObeyaState.closeSheet()) return false;
    const knop = document.getElementById(naam === 'menu' ? 'menu-btn' : 'filter-sheet-btn');
    if (knop) knop.focus({ preventScroll: true });
    return true;
  }

  // --- navigatie in de URL (idee 82) -------------------------------------
  // Het adres volgt het scherm (#/agenda, #/stukken/naam, #/hulp/pagina), zodat
  // je een link kunt delen en Vorige/Volgende van de browser werken. De
  // vertaling staat in js/router.js; hier alleen het lezen en schrijven.

  let adresActief = false; // pas na het opstarten, en niet tijdens het toepassen

  function huidigScherm() {
    return { view: ObeyaState.getView(), doc: ObeyaState.getOpenDocument(), helpPage: ObeyaState.getHelpPage(), timelineMode: ObeyaState.getTimelineMode() };
  }

  // vervangen: geen nieuwe stap in de geschiedenis (opstarten, een onbekend adres rechtzetten).
  function syncUrl(vervangen) {
    if (!adresActief) return;
    const hash = ObeyaRouter.toHash(huidigScherm());
    if (location.hash === hash) return;
    if (vervangen) location.replace(hash);
    else location.hash = hash;
  }

  function applyUrl() {
    const scherm = ObeyaRouter.fromHash(location.hash);
    if (!scherm) return;
    // Een link naar een bord: het verbindingsvenster met het adres ingevuld.
    // Er verandert niets tot iemand zelf Opslaan & testen kiest.
    if (scherm.connect) {
      ObeyaState.select('settings', null, 'view', { section: 'team', prefill: scherm.connect });
      return;
    }
    adresActief = false;
    try {
      if (scherm.view === 'help') {
        const pagina = scherm.helpPage && ObeyaHelpView.exists(scherm.helpPage) ? scherm.helpPage : ObeyaHelpView.METHODE;
        ObeyaState.openHelp(pagina);
      } else {
        if (scherm.view === 'documents') ObeyaState.openDocument(scherm.doc);
        // #/tijdlijn/planning opent de planning; #/tijdlijn zonder meer laat de
        // gekozen modus staan, behalve de planning (die heeft een eigen adres).
        if (scherm.view === 'timeline' && scherm.timelineMode) ObeyaState.setTimelineMode(scherm.timelineMode);
        else if (scherm.view === 'timeline' && ObeyaState.getTimelineMode() === 'planning') ObeyaState.setTimelineMode('notes');
        ObeyaState.setView(scherm.view);
        // Een gedeelde link naar een stuk: de stukken ophalen als dat nog niet gebeurd is.
        const docs = ObeyaState.getDocuments();
        if (scherm.view === 'documents' && docs.configured && !docs.fetchedAt && !docs.busy) ObeyaState.fetchDocuments();
      }
    } finally {
      adresActief = true;
    }
  }

  // Zet <mark> om elke treffer in de tekst onder `el` (idee 133). Alleen
  // gewone tekst: niet in invoervelden, keuzelijsten, scripts, iconen of wat
  // al gemarkeerd is. De tekst zelf verandert niet; een schermlezer leest hem
  // gewoon voor.
  const NIET_MARKEREN = 'input, textarea, select, option, script, style, svg, mark, [contenteditable]';
  function markeerZoekterm(el, term) {
    if (!el || !String(term || '').trim()) return;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => (!node.nodeValue.trim() || (node.parentElement && node.parentElement.closest(NIET_MARKEREN))
        ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    const teksten = [];
    while (walker.nextNode()) teksten.push(walker.currentNode);
    teksten.forEach((node) => {
      const delen = H.searchParts(node.nodeValue, term);
      if (!delen.some((d) => d.match)) return;
      const frag = document.createDocumentFragment();
      delen.forEach((d) => {
        if (!d.match) { frag.appendChild(document.createTextNode(d.text)); return; }
        const m = document.createElement('mark');
        m.className = 'search-hit';
        m.textContent = d.text;
        frag.appendChild(m);
      });
      node.parentNode.replaceChild(frag, node);
    });
  }

  function renderApp() {
    const dataset = ObeyaState.getDataset();
    if (!dataset) return;
    const filters = ObeyaState.getFilters();
    const view = ObeyaState.getView();
    const selection = ObeyaState.getSelection();
    // Zodat statusPill/statusSelect de statuslabels-configuratie van déze
    // dataset gebruiken zonder dat elke renderfunctie dataset moet
    // doorgeven — zie de toelichting bij setActiveDataset in ui-helpers.js.
    H.setActiveDataset(dataset);

    const focused = document.activeElement;
    const focusInfo = focused && focused.id ? {
      id: focused.id,
      selectionStart: 'selectionStart' in focused ? focused.selectionStart : null,
      selectionEnd: 'selectionEnd' in focused ? focused.selectionEnd : null,
    } : null;
    const scrollInfo = captureScroll();
    // Een opengeklapte <details> met een id blijft open na het opnieuw
    // tekenen (de gaten op de Agenda: open klikken, item bijwerken, terug).
    const openDetails = Array.from(root.querySelectorAll('details[open][id]'), (d) => d.id);

    // Kamer-modus is chrome-loos en vergroot — een <body>-klasse i.p.v. iets
    // binnen #app, zodat CSS de hele pagina kan aanpassen (zie css/styles.css).
    document.body.classList.toggle('presentation-mode', ObeyaState.isPresentationMode());
    // Ook op <html>: daar staat de basismaat, zodat alles in rem meegroeit.
    document.documentElement.classList.toggle('presentation-mode', ObeyaState.isPresentationMode());
    // Het pictogram van dit bord in het browsertabblad.
    const icoon = document.getElementById('app-favicon');
    const favicon = ObeyaData.getFavicon(dataset);
    if (icoon && icoon.getAttribute('href') !== favicon.href) icoon.setAttribute('href', favicon.href);

    root.innerHTML = `
      ${ObeyaToolbar.renderHeader(dataset, ObeyaState)}
      ${ObeyaToolbar.renderNotices(ObeyaState)}
      <div class="app-bar">
        ${ObeyaToolbar.renderTabs(view, dataset, { documents: ObeyaState.documentsAccess().may })}
        ${ObeyaToolbar.renderToolbar(ObeyaState)}
      </div>
      ${ObeyaToolbar.renderFilterBar(dataset, filters, ObeyaState.hasActiveFilters(), ObeyaState.getChipFilterMode(),
        ObeyaToolbar.filtersForView(view, { matrixMode: ObeyaState.getMatrixMode(), canvasLens: ObeyaState.getCanvasState().lens, timelineMode: ObeyaState.getTimelineMode() }),
        ObeyaState.getOpenFilterMenu(),
        { sheet: ObeyaState.getOpenSheet(), searchOpen: ObeyaState.isSearchOpen(),
          zoom: ['board', 'list'].includes(view) ? ObeyaState.getZoomLevel() : null,
          extra: view === 'canvas' ? ObeyaCanvas.lineLegend() : '',
          me: (ObeyaState.getMe() || {}).name || '' })}
      <main class="board-main">${view === 'canvas'
        ? ObeyaCanvas.render(dataset, filters, ObeyaState.getCanvasState())
        : view === 'timeline' && ObeyaState.getTimelineMode() === 'planning'
          ? ObeyaPlanning.render(dataset, filters, { objectiveId: ObeyaState.getPlanningObjective(), toggle: ObeyaBoard.timelineModeToggle('planning'), editable: !ObeyaState.isPresentationMode(), notice: planningMelding })
        : view === 'teamplan'
          ? ObeyaTeamPlanView.render(dataset, { attentionOpen: ObeyaState.isTeamPlanAttentionOpen() })
        : view === 'documents'
          ? ObeyaDocsView.render(ObeyaState.getDocuments(), ObeyaState.getOpenDocument())
        : view === 'help'
          ? ObeyaHelpView.render(ObeyaState.getHelpPage(), { back: ObeyaToolbar.viewLabel(ObeyaState.getViewBeforeHelp()), vars: helpVars() })
          : ObeyaBoard.render(dataset, filters, view, ObeyaState.getZoomLevel(), ObeyaState.getMatrixMode(),
            { agendaTop: view === 'agenda' ? ObeyaHistoryView.agendaBlock(dataset, ObeyaState.getMe(), ObeyaState.getRejectingChange(), ObeyaState.getReviewNotice(), ObeyaState.getRevertProblems(), ObeyaState.getConfirmGate()) : '',
              // De inbox na de bespreekpunten: eerst de afwijkingen, dan het nieuwe werk
              // (advies Obeya-coach en teamcoördinator, 1 december 2026).
              agendaBottom: view === 'agenda' ? ObeyaInboxView.block(ObeyaState.getInbox(), ObeyaState.isGitConfigured(), ObeyaState.landedFromInbox) + ObeyaHistoryView.meetingButton(dataset) : '',
              timeline: view === 'timeline' && ObeyaState.getTimelineMode() !== 'notes' ? {
                mode: ObeyaState.getTimelineMode(),
                changes: ObeyaHistoryView.timelineChanges(dataset, ObeyaState.getShowAllChanges()),
                since: ObeyaHistoryView.since(dataset),
                toggleAll: ObeyaHistoryView.allToggle(ObeyaState.getShowAllChanges(), 'timeline'),
              } : { mode: 'notes' } })}</main>
      ${ObeyaInstall.render(ObeyaState.isPresentationMode())}
      ${ObeyaModal.render(dataset, selection, ObeyaState.getEditingNoteId(), ObeyaState.getGitTestResult(), ObeyaState.getPendingMerge(), ObeyaState.getReview(), { me: ObeyaState.getMe(), gate: ObeyaState.getConfirmGate(), access: ObeyaState.boardSettingsAccess(), githubTeams: ObeyaState.getGithubTeams(), repoFullName: ObeyaState.getRepoFullName(), repoOwnerType: ObeyaState.getRepoOwnerType(), teamAccess: ObeyaState.getTeamAccess(), autoPull: ObeyaState.getAutoPull(), autoShare: ObeyaState.getAutoShare(), kleuren: ObeyaKleurenschema.huidig(), rejecting: ObeyaState.getRejectingChange(), problems: ObeyaState.getRevertProblems(), showAll: ObeyaState.getShowAllChanges(), feedback: ObeyaState.getFeedback() })}
    `;

    // Stukken: staat vast dat je ze mag zien (na het nagaan bij GitHub), en
    // zijn ze nog niet opgehaald, dan nu. Na het tekenen, zodat ophalen niet
    // midden in het tekenen opnieuw laat tekenen.
    if (view === 'documents') {
      const docs = ObeyaState.getDocuments();
      if (docs.access.may && docs.configured && !docs.fetchedAt && !docs.busy && !docs.error) setTimeout(() => ObeyaState.fetchDocuments(), 0);
    }

    openDetails.forEach((id) => { const d = document.getElementById(id); if (d) d.open = true; });
    // Achter een open blad is de rest van de pagina niet bereikbaar, ook niet
    // voor een schermlezer (review UX-designer).
    const openBlad = root.querySelector('#menu-sheet, .filter-bar--sheet-open .filter-sheet');
    if (openBlad) maakRestInert(openBlad);
    // Het blad Filter zegt hoeveel items er met deze filters in beeld zijn.
    const telling = root.querySelector('.filter-bar--sheet-open .filter-sheet__count');
    if (telling) {
      const ids = new Set(Array.from(root.querySelectorAll('main [data-open], main [data-node]'), (el) => el.getAttribute('data-open') || el.getAttribute('data-node')));
      telling.textContent = `Toon ${ids.size} ${ids.size === 1 ? 'item' : 'items'}`;
    }
    // Idee 133: de zoekterm gemarkeerd in de weergave, alleen waar zoeken iets doet.
    if (filters.search && ObeyaToolbar.filtersForView(view, { matrixMode: ObeyaState.getMatrixMode(), canvasLens: ObeyaState.getCanvasState().lens, timelineMode: ObeyaState.getTimelineMode() }).has('search')) {
      markeerZoekterm(root.querySelector('main.board-main'), filters.search);
    }
    // In de kamermodus staat de legenda van de rustige status altijd open.
    if (ObeyaState.isPresentationMode()) { const legenda = document.getElementById('status-legend'); if (legenda) legenda.open = true; }

    let focusRestored = false;
    if (focusInfo) {
      const el = document.getElementById(focusInfo.id);
      if (el) {
        // preventScroll, want de scrollposities zetten we hieronder zelf terug;
        // anders springt de pagina alsnog naar het veld toe.
        el.focus({ preventScroll: true });
        focusRestored = true;
        if (focusInfo.selectionStart != null && typeof el.setSelectionRange === 'function') {
          try { el.setSelectionRange(focusInfo.selectionStart, focusInfo.selectionEnd); } catch (e) { /* not a text field */ }
        }
      }
    }
    // A modal that just opened (or whose previously focused control, e.g. a
    // theme-column header, no longer exists after re-render) gets focus
    // moved into it, so keyboard users land inside the dialog and Escape /
    // Tab keep working from there.
    if (!focusRestored && selection) {
      const modalEl = root.querySelector('.modal');
      if (modalEl) {
        modalEl.setAttribute('tabindex', '-1');
        modalEl.focus({ preventScroll: true });
      }
    }

    toonActieveTab(root);

    // De lijnen van het canvas kunnen pas getekend worden als de kaarten er
    // staan en hun maat hebben; daarna pas de scrollpositie terugzetten, want
    // die hangt af van de maat die drawConnections het canvas geeft.
    if (view === 'canvas') {
      ObeyaCanvas.drawConnections(root);
      // Verschuiven en verbinden op de muur (alleen in de lens Keten).
      ObeyaWall.attach(root, wallApi);
      const doel = ObeyaState.consumeCanvasScrollTarget();
      // De mindmap heeft zijn midden in het midden: daar beginnen met kijken.
      if (ObeyaState.consumeMindmapCenter()) {
        const vp = root.querySelector('.canvas-viewport');
        const visie = root.querySelector('.mm-node--vision');
        if (vp && visie) {
          restoreScroll(scrollInfo);
          visie.scrollIntoView({ block: 'center', inline: 'center' });
          return;
        }
      }
      restoreScroll(scrollInfo);
      const el = doel && root.querySelector(`.canvas-stage [data-node="${CSS.escape(doel)}"]`);
      if (el) el.scrollIntoView({ block: 'nearest', inline: 'center' });
      return;
    }
    // Slepen op het Bord (doelen en thema's).
    if (view === 'board') ObeyaWall.attachBoard(root, wallApi);
    restoreScroll(scrollInfo);
  }

  // Op een smal scherm schuift de tabbalk; het open tabblad moet in beeld zijn.
  // Alleen horizontaal in de balk zelf, zodat de pagina niet verspringt.
  function toonActieveTab(root) {
    // Na de opmaak: de balk krijgt pas dan zijn definitieve breedte.
    requestAnimationFrame(() => schuifNaarActieveTab(root));
  }
  // Ook na het draaien van de telefoon of het verkleinen van het venster.
  window.addEventListener('resize', H.debounce(() => schuifNaarActieveTab(root), 150));

  function schuifNaarActieveTab(root) {
    const tab = root.querySelector('.tabs .tab--active');
    const balk = tab && tab.parentElement;
    if (!balk || balk.scrollWidth <= balk.clientWidth) return;
    const t = tab.getBoundingClientRect();
    const b = balk.getBoundingClientRect();
    // Ook als hij half onder de vervaging rechts staat (review UI-designer).
    if (t.left < b.left + 16 || t.right > b.right - 40) balk.scrollLeft += t.left - b.left - (b.width - t.width) / 2;
  }

  // Wat de muur (js/wall.js) mag doen: muteren via de state (dus met
  // ongedaan maken), opnieuw tekenen na afbreken, bevestiging vragen en
  // verbinden. Verbinden eerst op een kopie: bestaat de koppeling al, dan
  // geen lege stap in ongedaan maken.
  const wallApi = {
    mutate: (fn, label) => ObeyaState.mutate(fn, label),
    rerender: () => render(),
    // Na een verschuiving met het toetsenbord de focus terug op hetzelfde item.
    focus: (selector) => { const el = root.querySelector(selector); if (el) el.focus({ preventScroll: false }); },
    confirm: (msg) => confirmDialog(msg),
    convert: (type, id, opts) => convertItem(type, id, opts),
    // Een resultaat naar een ander doel: eerst zeggen wat er met het werk gebeurt.
    moveResult: (mrId, objectiveId, beforeId) => {
      const ds = ObeyaState.getDataset();
      const mr = ObeyaData.findMeasurableResult(ds, mrId);
      const naar = ObeyaData.findObjective(ds, objectiveId);
      if (!mr || !naar) { render(); return; }
      if (!confirmDialog(`"${mr.name}" naar het doel "${naar.title}" verplaatsen?\n\nWerk dat alleen aan dit resultaat hangt gaat mee; werk dat ook aan andere resultaten hangt blijft staan en draagt via een relatie bij. Ongedaan maken kan.`)) { render(); return; }
      ObeyaState.mutate((d) => ObeyaData.moveMeasurableResult(d, mrId, { objectiveId, beforeId }), 'meetbaar resultaat naar een ander doel');
    },
    connect: (fromId, mrId) => {
      const proef = ObeyaData.connectToMeasurableResult(JSON.parse(JSON.stringify(ObeyaState.getDataset())), fromId, mrId);
      if (proef === 'link' || proef === 'relation') {
        ObeyaState.mutate((ds) => ObeyaData.connectToMeasurableResult(ds, fromId, mrId), 'verbonden met meetbaar resultaat');
      } else {
        render();
      }
    },
  };

  // Lettertypes en vensterbreedte kunnen kaarten na het tekenen nog van maat
  // laten veranderen; dan kloppen de lijnen niet meer.
  window.addEventListener('resize', H.debounce(() => {
    if (ObeyaState.getView() !== 'canvas') return;
    ObeyaState.resetCanvasLayout();
    const stage = root.querySelector('.canvas-stage');
    if (stage) delete stage.dataset.layoutWidth;
    ObeyaCanvas.drawConnections(root);
  }, 150));

  // Samenhang: het scrollwiel zoomt op de plek van de muis (ook knijpen op
  // een trackpad, dat de browser als wiel met Ctrl doorgeeft). De lijnen
  // schalen mee met het podium, dus opnieuw tekenen is niet nodig.
  root.addEventListener('wheel', (e) => {
    if (!e.target.closest('.canvas-viewport')) return;
    e.preventDefault();
    const huidig = ObeyaState.getCanvasState().zoom;
    const stap = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
    const res = ObeyaCanvas.zoomAt(root, huidig * stap, e.clientX, e.clientY);
    if (res) ObeyaState.rememberCanvasZoom(res.zoom, res.layoutWidth);
  }, { passive: false });

  // Verschuiven door de lege achtergrond te slepen; kaarten en knoppen blijven
  // gewoon klikbaar.
  let pan = null;
  root.addEventListener('pointerdown', (e) => {
    const viewport = e.target.closest('.canvas-viewport');
    if (!viewport || e.button !== 0) return;
    if (e.target.closest('.cv-card, .cv-theme__head, .cv-group__head, .cv-lane__head, .cv-vision, button, a, select, input')) return;
    pan = { viewport, x: e.clientX, y: e.clientY, left: viewport.scrollLeft, top: viewport.scrollTop, id: e.pointerId };
    viewport.setPointerCapture(e.pointerId);
    viewport.classList.add('is-panning');
  });
  root.addEventListener('pointermove', (e) => {
    if (!pan || e.pointerId !== pan.id) return;
    pan.viewport.scrollLeft = pan.left - (e.clientX - pan.x);
    pan.viewport.scrollTop = pan.top - (e.clientY - pan.y);
  });
  const stopPan = (e) => {
    if (!pan || e.pointerId !== pan.id) return;
    pan.viewport.classList.remove('is-panning');
    pan = null;
  };
  root.addEventListener('pointerup', stopPan);
  root.addEventListener('pointercancel', stopPan);

  function confirmDialog(message) {
    return window.confirm(message);
  }

  // --- uitstel (idee 130, stap 2) -----------------------------------------
  // Schuift een streefkwartaal of deadline naar later, dan vraagt de app
  // waarom. Was het item al te laat, dan is een reden verplicht (keuze David);
  // anders mag hij leeg. De verschuiving zelf komt bij Te bevestigen op de
  // Agenda (besluit David, advies Obeya-coach). Geeft null als iemand
  // annuleert, anders { reden } (reden '' = geen notitie).
  const KLAAR = (type, status) => status === 'done' || (type !== 'measurableResult' && status === 'green');

  function uitstelVraag(type, id, velden) {
    const ds = ObeyaState.getDataset();
    const found = ObeyaData.findAny(ds, id);
    if (!found) return { reden: '' };
    const item = found.entity;
    const na = { ...item, ...velden };
    let van = '';
    let naar = '';
    let teLaat = false;
    if (type === 'action') {
      if (!item.dueDate || !na.dueDate || na.dueDate <= item.dueDate) return { reden: '' };
      van = H.formatDate(item.dueDate);
      naar = H.formatDate(na.dueDate);
      teLaat = !KLAAR(type, item.status) && item.dueDate < new Date().toISOString().slice(0, 10);
    } else {
      const r0 = ObeyaData.planRange(item);
      const jaar = na.periodYear ? Number(na.periodYear) : null;
      const r1 = jaar ? ObeyaData.planRange({ periodYear: jaar, periodQuarter: na.periodQuarter ? Number(na.periodQuarter) : null }) : null;
      if (!r0 || !r1 || r1.end <= r0.end) return { reden: '' };
      van = ObeyaData.formatPeriod(item.periodYear, item.periodQuarter);
      naar = ObeyaData.formatPeriod(jaar, na.periodQuarter ? Number(na.periodQuarter) : null);
      teLaat = !KLAAR(type, item.status) && ObeyaData.isLate(item);
    }
    const naam = item.name || item.title || 'Dit item';
    const vraag = `"${naam}" schuift van ${van} naar ${naar}.\n\nWaarom?${teLaat ? ' Het is al te laat, dus een reden is nodig.' : ' (Mag leeg.)'}\n\nDe verschuiving komt bij Te bevestigen op de Agenda; de reden wordt een notitie Besluit.`;
    for (;;) {
      const antwoord = window.prompt(vraag, '');
      if (antwoord === null) return null;
      const reden = antwoord.trim();
      if (reden || !teLaat) return { reden, van, naar };
    }
  }

  // --- slepen in de planning (idee 130, stap 3) ----------------------------
  // Eén sleep (of toets) is één stap: zelfde vraag naar een reden als in het
  // detailscherm, één keer ongedaan maken, en uitstel naar Te bevestigen. Na
  // afloop een melding voor de schermlezer, en de focus terug op de balk.
  let planningMelding = '';

  function planningOpslaan(type, id, wat, focus) {
    const ds = ObeyaState.getDataset();
    const found = ObeyaData.findAny(ds, id);
    if (!found) return;
    const item = found.entity;
    const naam = item.name || item.title || '';
    let velden;
    let nu;
    if (type === 'action') {
      const datum = ObeyaData.shiftDueDate(item.dueDate, wat.quarters);
      if (!datum) return;
      velden = { dueDate: datum };
      nu = H.formatDate(datum);
    } else {
      velden = ObeyaData.planFields(wat.start, wat.end);
      nu = wat.start === wat.end ? ObeyaPlanning.kwartaalNaam(wat.end) : `${ObeyaPlanning.kwartaalNaam(wat.start)} tot en met ${ObeyaPlanning.kwartaalNaam(wat.end)}`;
    }
    const uitstel = uitstelVraag(type, id, velden);
    if (!uitstel) { planningMelding = `${naam}: niet verschoven.`; render(); terugNaarBalk(focus); return; }
    const fn = { measurableResult: ObeyaData.updateMeasurableResult, project: ObeyaData.updateProject, action: ObeyaData.updateAction }[type];
    planningMelding = `${naam}: nu ${nu}.${uitstel.naar ? ' Staat bij Te bevestigen op de Agenda.' : ''}`;
    ObeyaState.mutate((d) => { fn(d, id, velden); uitstelNotitie(d, id, uitstel); }, uitstel.naar ? 'planning verschoven' : 'planning aangepast');
    // De melding staat tot de volgende keer tekenen in de live-regio.
    setTimeout(() => { planningMelding = ''; }, 0);
    terugNaarBalk(focus);
  }

  function terugNaarBalk(focus) {
    if (!focus) return;
    const sel = focus.edge
      ? `.gantt-grip[data-plan="${CSS.escape(focus.plan)}"][data-edge="${focus.edge}"]`
      : `[data-plan="${CSS.escape(focus.plan)}"]:not(.gantt-grip)`;
    const el = root.querySelector(sel);
    if (el) el.focus({ preventScroll: true });
  }

  // De reden als notitie Besluit bij het item, in dezelfde stap als de
  // verschuiving (één keer ongedaan maken haalt beide weg).
  function uitstelNotitie(ds, id, uitstel) {
    if (!uitstel || !uitstel.reden) return;
    // Het doel waar het item onder hangt: daar staan de notities.
    const doel = ds.themes.flatMap((t) => t.objectives).find((o) => o.measurableResults.some((m) => m.id === id)
      || o.projects.some((p) => p.id === id || (p.actions || []).some((a) => a.id === id))
      || (o.actions || []).some((a) => a.id === id));
    if (!doel) return;
    const me = ObeyaState.getMe();
    ObeyaData.createNote(ds, doel.id, { text: `Verschoven van ${uitstel.van} naar ${uitstel.naar}. Reden: ${uitstel.reden}`, type: 'decision', author: me ? me.name : '', relatedItemId: id });
  }

  // -----------------------------------------------------------------------
  // Save handlers (one per entity type). Each reads the currently rendered
  // edit form by known field ids, validates the minimum, applies the
  // mutation and switches the modal back to the view mode of the result.
  // -----------------------------------------------------------------------

  // Betrokkenen uit het formulier; opschonen (dubbelen, de eigenaar zelf)
  // doet de datalaag.
  // "Muur per thema voor" doet alleen iets als dat vel gekozen is.
  function syncPrintThemeChoice() {
    const vel = root.querySelector('.modal input[name="print-sheet"][value="themeWall"]');
    const keuze = document.getElementById('f-print-theme');
    if (vel && keuze) keuze.disabled = !vel.checked;
  }

  // Een venster sluiten en de focus terugzetten op de knop die het opende,
  // zodat wie met het toetsenbord werkt niet bovenaan de pagina begint.
  const OPENERS = { settings: '[data-action="open-settings"]', printSheets: '[data-action="open-print"]', reviewRound: '[data-action="open-review"]', inboxNew: '[data-action="inbox-new"]', feedback: '[data-action="open-feedback"]', vision: '[data-action="open-vision"]' };
  // Het laatst geopende item, voor de context van de feedback (idee 100).
  let laatsteItem = null;
  const ITEMSOORTEN = { theme: 'Thema', objective: 'Doel', measurableResult: 'Meetbaar resultaat', project: 'Project', action: 'Actie' };

  function closeModal() {
    const sel = ObeyaState.getSelection();
    if (sel && ITEMSOORTEN[sel.type] && sel.id) laatsteItem = { type: sel.type, id: sel.id };
    flushReviewFields();
    ObeyaState.closeSelection();
    const opener = (sel && (sel.type === 'inboxTriage'
      ? root.querySelector(`[data-issue="${sel.id}"]`) || root.querySelector('#inbox-kop')
      : OPENERS[sel.type] && root.querySelector(OPENERS[sel.type])))
      || (vensterOpener && root.querySelector(`[data-open="${CSS.escape(vensterOpener)}"]`));
    vensterOpener = null;
    if (opener) opener.focus({ preventScroll: true });
  }

  // Project ↔ actie (idee 65). Een bevestiging alleen als er iets niet
  // meegaat; ongedaan maken kan altijd.
  // Per soort: waar het naartoe gaat, de functies uit de datalaag, en de
  // tekst voor de bevestiging en ongedaan maken (idee 65 en 71).
  // Per soort en waarheen (idee 126: een resultaat en een project kunnen
  // elk twee kanten op). Zonder "waarheen" (slepen op de muur) de oude.
  const OMZETTEN = {
    'project>action': { naar: 'action', zin: 'Dit project wordt een actie', label: 'project omgezet naar actie', losses: 'conversionLosses', blocker: 'conversionBlocker', doe: 'convertProjectToAction' },
    'action>project': { naar: 'project', zin: 'Deze actie wordt een project', label: 'actie omgezet naar project', losses: 'conversionLosses', blocker: 'conversionBlocker', doe: 'convertActionToProject' },
    'objective>measurableResult': { naar: 'measurableResult', zin: 'Dit doel wordt een meetbaar resultaat', label: 'doel omgezet naar meetbaar resultaat', losses: 'levelLosses', blocker: 'levelBlocker', doe: 'convertObjectiveToMeasurableResult' },
    'measurableResult>objective': { naar: 'objective', zin: 'Dit meetbare resultaat wordt een doel', label: 'meetbaar resultaat omgezet naar doel', losses: 'levelLosses', blocker: 'levelBlocker', doe: 'convertMeasurableResultToObjective' },
    'measurableResult>project': { naar: 'project', zin: 'Dit meetbare resultaat wordt een project onder hetzelfde doel', label: 'meetbaar resultaat omgezet naar project', losses: 'resultProjectLosses', blocker: 'resultProjectBlocker', doe: 'convertMeasurableResultToProject' },
    // Een project heeft geen "Klaar als": daarna meteen het bewerkscherm,
    // met de cursor in dat veld (advies obeya-coach).
    'project>measurableResult': { naar: 'measurableResult', zin: 'Dit project wordt een meetbaar resultaat onder hetzelfde doel', label: 'project omgezet naar meetbaar resultaat', losses: 'resultProjectLosses', blocker: 'resultProjectBlocker', doe: 'convertProjectToMeasurableResult', daarna: 'edit', veld: 'f-done-criterion' },
  };
  const STANDAARD_OMZETTING = { project: 'action', action: 'project', objective: 'measurableResult', measurableResult: 'objective' };
  const omzetting = (type, naar) => OMZETTEN[`${type}>${naar || STANDAARD_OMZETTING[type]}`];

  // Omzetten zonder gekozen bestemming: in tekst en met een pictogram (niet
  // alleen in kleur), en de keuzelijst krijgt de focus.
  function geenBestemming(keuze) {
    const hint = document.getElementById('convert-hint-objective');
    if (hint) {
      hint.classList.add('convert-row__hint--error');
      hint.innerHTML = `${H.icon('triangle-alert', { size: 16 })} Kies eerst een doel.`;
    }
    keuze.setAttribute('aria-invalid', 'true');
    keuze.focus();
  }

  // Een bestemming gekozen: de knop doet het, en de uitleg noemt het doel
  // voluit (in de keuzelijst kan een lange naam afgekapt zijn).
  function bestemmingGekozen(keuze) {
    const hint = document.getElementById('convert-hint-objective');
    const knop = root.querySelector('[data-action="convert-item"][data-type="objective"]');
    const doel = keuze.value ? ObeyaData.findObjective(ObeyaState.getDataset(), keuze.value) : null;
    if (hint) {
      hint.classList.remove('convert-row__hint--error');
      hint.textContent = doel ? `Wordt een meetbaar resultaat van: ${doel.title}` : 'Kies eerst het doel waaronder dit resultaat komt.';
    }
    if (doel) keuze.removeAttribute('aria-invalid');
    if (knop) {
      if (doel) knop.removeAttribute('aria-disabled');
      else knop.setAttribute('aria-disabled', 'true');
    }
  }

  function convertWarning(type, id, opts, naarSoort) {
    const s = omzetting(type, naarSoort);
    const ds = ObeyaState.getDataset();
    const weg = ObeyaData[s.losses](ds, type, id);
    // Een doel met eigen resultaten: zeggen welke er meeverhuizen, en waarheen.
    const doel = type === 'objective' ? ObeyaData.findObjective(ds, id) : null;
    const naar = doel && opts && opts.objectiveId ? ObeyaData.findObjective(ds, opts.objectiveId) : null;
    const mee = doel && naar && doel.measurableResults.length
      ? `De meetbare resultaten van dit doel verhuizen mee naar "${naar.title}":\n- ${doel.measurableResults.map((m) => m.name).join('\n- ')}\n\n`
      : '';
    // Altijd vragen als er een bestemming is gekozen, met die bestemming
    // erbij: anders zie je een verkeerde keuze pas achteraf.
    if (!weg.length && !mee && !naar) return true;
    return confirmDialog(`${s.zin}${naar ? ` van "${naar.title}"` : ''}.\n\n${mee}${weg.length ? `Wat niet meegaat of verandert:\n- ${weg.join('\n- ')}\n\n` : ''}Naam, eigenaar, omschrijving, notities, relaties en het werk eronder gaan wel mee. Ongedaan maken kan.`);
  }

  function convertItem(type, id, opts, naarSoort) {
    const s = omzetting(type, naarSoort);
    if (!s) return;
    const blokkade = ObeyaData[s.blocker](ObeyaState.getDataset(), type, id, opts);
    if (blokkade) { alert(blokkade); render(); return; }
    if (!convertWarning(type, id, opts, naarSoort)) { render(); return; }
    let nieuw = null;
    ObeyaState.mutate((ds) => { nieuw = ObeyaData[s.doe](ds, id, opts); }, s.label);
    if (!nieuw) { render(); return; }
    const sel = ObeyaState.getSelection();
    if (sel && sel.id === id) {
      ObeyaState.select(s.naar, nieuw.id, s.daarna || 'view', {});
      const veld = s.veld && document.getElementById(s.veld);
      if (veld) veld.focus();
    }
  }

  // Een resultaat elders bij het project zetten (idee 64): kiezen in de
  // keuzelijst zet het als vinkje erbij. Alleen in het formulier; pas bij
  // Opslaan wordt het een relatie.
  function addElsewhere() {
    const keuze = document.getElementById('f-mr-elsewhere');
    const lijst = root.querySelector('[data-elsewhere-list]');
    if (!keuze || !lijst || !keuze.value) return;
    const bestaand = lijst.querySelector(`[data-mr-elsewhere][value="${CSS.escape(keuze.value)}"]`);
    if (bestaand) {
      bestaand.checked = true;
    } else {
      const mr = ObeyaData.findMeasurableResult(ObeyaState.getDataset(), keuze.value);
      if (!mr) return;
      lijst.insertAdjacentHTML('beforeend', ObeyaModal.elsewhereChip(ObeyaState.getDataset(), mr));
    }
    keuze.value = '';
    keuze.focus();
  }

  // --- inbox -----------------------------------------------------------

  function inboxItem(number) {
    return ObeyaState.getInbox().items.find((i) => i.number === Number(number)) || null;
  }

  // Wat er in het besluitvenster is ingevuld, zodat wisselen van keuze of
  // soort niets weggooit.
  function inboxFields() {
    const uit = {};
    [['type', 'f-inbox-type'], ['parentId', 'f-inbox-parent'], ['name', 'f-inbox-name'], ['owner', 'f-inbox-owner'],
      ['targetId', 'f-inbox-target'], ['date', 'f-inbox-date'], ['reason', 'f-inbox-reason']].forEach(([k, id]) => {
      if (document.getElementById(id)) uit[k] = val(id);
    });
    return uit;
  }

  // De gegevens van het bord voor de handleiding (idee 119): de naam die GitHub
  // nu gebruikt als die bekend is, anders het opgeslagen adres.
  function helpVars() {
    const s = ObeyaGitBackend.getSettings();
    const canon = /^([^/\s]+)\/([^/\s]+)$/.exec(ObeyaState.getRepoFullName() || '');
    if (canon) return { organisatie: canon[1], repo: canon[2] };
    return s && s.owner && s.repo ? { organisatie: s.owner, repo: s.repo } : null;
  }

  // Feedback gaat naar het data-repo van het bord. Zonder adres is er geen
  // plek: dan vraagt het venster eerst te verbinden (er is geen vaste plek in
  // de broncode meer, idee 113).
  function feedbackRepoUrl() {
    const s = ObeyaGitBackend.getSettings();
    return s && s.owner && s.repo ? `https://github.com/${s.owner}/${s.repo}` : '';
  }

  const LENZEN = { strategic: 'Strategisch', operational: 'Operationeel', chain: 'Keten' };
  const INDELINGEN = { rows: 'Onder elkaar', org: 'Organogram', mindmap: 'Mindmap' };

  function feedbackContext() {
    const dataset = ObeyaState.getDataset();
    const view = ObeyaState.getView();
    const cs = ObeyaState.getCanvasState();
    const opts = { matrixMode: ObeyaState.getMatrixMode(), canvasLens: cs.lens };
    let item = null;
    if (laatsteItem) {
      const gevonden = ObeyaData.findAny(dataset, laatsteItem.id);
      const e = gevonden && gevonden.entity;
      item = { type: laatsteItem.type, typeLabel: ITEMSOORTEN[laatsteItem.type], id: laatsteItem.id, name: e ? (e.title || e.name || '') : '' };
    }
    const me = ObeyaState.getMe();
    return {
      view,
      viewLabel: ObeyaToolbar.viewLabel(view),
      detail: view === 'canvas' ? [LENZEN[cs.lens] || cs.lens, cs.lens === 'chain' ? INDELINGEN[cs.chainLayout] : ''].filter(Boolean).join(', ') : '',
      filters: ObeyaToolbar.activeFilterLabels(dataset, ObeyaState.getFilters(), view, opts),
      item,
      width: window.innerWidth,
      version: OBEYA_APP_VERSION,
      me: me ? me.name : '',
    };
  }

  function openFeedback() {
    const configured = ObeyaState.isGitConfigured();
    const repo = feedbackRepoUrl();
    ObeyaState.select('feedback', null, 'view', {
      soort: 'opmerking', text: '', withItemName: false, error: '', sent: null,
      context: feedbackContext(), configured, repoUrl: repo,
      allUrl: repo ? `${repo}/issues?q=is%3Aissue+is%3Aopen+label%3Afeedback` : '',
    });
    const veld = root.querySelector('#f-feedback-text');
    if (veld) veld.focus({ preventScroll: true });
    if (configured) ObeyaState.loadFeedback();
  }

  // Terwijl je typt: de tekst bewaren zonder opnieuw te tekenen, en na een
  // korte pauze de lijst met vergelijkbare feedback bijwerken.
  let feedbackTimer = null;
  function feedbackTyping(veld) {
    const sel = ObeyaState.getSelection();
    if (!sel || sel.type !== 'feedback') return;
    sel.context.text = veld.value;
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => {
      const doel = root.querySelector('#feedback-similar');
      const fb = ObeyaState.getFeedback();
      if (doel && !fb.loading) doel.innerHTML = ObeyaFeedbackView.similarList(fb.items, veld.value, sel.context.context.view);
    }, 300);
  }

  async function submitFeedback() {
    const sel = ObeyaState.getSelection();
    if (!sel || sel.type !== 'feedback') return;
    const c = sel.context;
    const veld = root.querySelector('#f-feedback-text');
    const text = veld ? veld.value : c.text;
    const kind = root.querySelector('input[name="feedback-kind"]:checked');
    const naam = root.querySelector('#f-feedback-itemname');
    const fields = { text, soort: kind ? kind.value : c.soort, context: { ...c.context, withItemName: naam ? naam.checked : false } };
    if (!String(text || '').trim()) {
      ObeyaState.updateSelectionContext({ text, soort: fields.soort, error: 'Schrijf eerst wat je kwijt wilt.' });
      const v = root.querySelector('#f-feedback-text');
      if (v) v.focus();
      return;
    }
    if (!c.configured) {
      const url = ObeyaFeedback.newIssueUrl(c.repoUrl, ObeyaFeedback.newIssue(fields));
      if (url) window.open(url, '_blank', 'noopener');
      closeModal();
      return;
    }
    ObeyaState.updateSelectionContext({ text, soort: fields.soort, withItemName: fields.context.withItemName, error: '' });
    const res = await ObeyaState.sendFeedback(fields);
    if (res.error === 'busy') return;
    if (res.ok) {
      ObeyaState.updateSelectionContext({ sent: res });
      const sluit = root.querySelector('.modal [data-action="close-modal"].btn');
      if (sluit) sluit.focus();
    } else {
      ObeyaState.updateSelectionContext({ error: `Versturen lukte niet: ${H.gitErrorMessage(res.error)} Je tekst staat er nog; probeer het opnieuw.` });
    }
  }

  function focusFirstField() {
    const veld = root.querySelector('.modal .inbox-form input, .modal .inbox-form select, .modal .inbox-form textarea');
    if (veld) veld.focus({ preventScroll: true });
  }

  function openInbox() {
    ObeyaState.setView('agenda');
    const kop = document.getElementById('inbox-kop');
    if (kop) kop.focus({ preventScroll: true });
  }

  // Een stap in de inbox: het venster blijft open en zegt wat er misging, of
  // sluit als het gelukt is.
  async function inboxStep(stap) {
    ObeyaState.updateSelectionContext({ ...inboxFields(), busy: true, error: '' });
    let res;
    try {
      res = await stap();
    } catch (err) {
      console.error(err);
      res = { ok: false, error: 'network' };
    }
    if (res.ok) { closeModal(); return; }
    ObeyaState.updateSelectionContext({ busy: false, error: ObeyaInboxView.foutTekst(res) });
  }

  function handleInboxTriage(form) {
    const item = inboxItem(form.dataset.issue);
    if (!item) return;
    const f = inboxFields();
    const kind = form.dataset.kind;
    if (kind === 'land') {
      if (!f.parentId || !f.name.trim() || !f.owner) {
        ObeyaState.updateSelectionContext({ ...f, error: 'Kies waar het onder komt, geef het een naam en een eigenaar.' });
        return;
      }
      inboxStep(() => ObeyaState.landInboxItem(item, { type: f.type, parentId: f.parentId, name: f.name, owner: f.owner }));
    } else if (kind === 'merge') {
      if (!f.targetId) { ObeyaState.updateSelectionContext({ ...f, error: 'Kies het item om mee samen te voegen.' }); return; }
      inboxStep(() => ObeyaState.mergeInboxItem(item, f.targetId));
    } else if (kind === 'park') {
      if (!f.date) { ObeyaState.updateSelectionContext({ ...f, error: 'Kies de datum waarop het terugkomt.' }); return; }
      inboxStep(() => ObeyaState.parkInboxItem(item, f.date, f.reason));
    } else if (kind === 'reject') {
      if (!f.reason.trim()) { ObeyaState.updateSelectionContext({ ...f, error: 'Geef een reden; de melder ziet hem.' }); return; }
      inboxStep(() => ObeyaState.rejectInboxItem(item, f.reason));
    }
  }

  async function handleInboxFinish(number) {
    const item = inboxItem(number);
    if (!item) return;
    const res = await ObeyaState.finishLandedInboxItem(item);
    if (!res.ok) alert(ObeyaInboxView.foutTekst(res));
  }

  // --- instellingen -----------------------------------------------------

  // Opent het instellingenvenster op een onderdeel; de focus gaat naar dat
  // onderdeel in de zijbalk, zodat je met de pijltjes verder kunt.
  function openSettings(section) {
    ObeyaState.select('settings', null, 'view', { section: section || 'board' });
    const tab = document.getElementById(`settings-tab-${section || 'board'}`);
    if (tab) tab.focus({ preventScroll: true });
  }

  // Na opslaan in Instellingen blijft het venster open en zegt het dat het
  // gelukt is; een los scherm (oude ingang) sluit zoals voorheen.
  function afterSettingsSave(melding) {
    const sel = ObeyaState.getSelection();
    if (!sel || sel.type !== 'settings') { ObeyaState.closeSelection(); return; }
    const noticeEl = root.querySelector('.settings__notice');
    if (noticeEl) noticeEl.textContent = `${melding || 'Opgeslagen'}. Ongedaan maken kan met de pijl terug of Ctrl/Cmd+Z.`;
  }

  const REVIEW_FOUT = {
    'no-me': 'Kies eerst wie je bent, bij Instellingen → Team en opslag.',
    'not-allowed': 'Jouw rol mag geen wijzigingen bevestigen.',
    'not-in-team': 'Je zit niet in het team Bevestigers op GitHub. Wie erin zit, regelt een eigenaar van de organisatie.',
    'team-unknown': 'De app kon bij GitHub niet nagaan of je mag bevestigen. Kijk bij Instellingen → Team en opslag.',
    'not-pending': 'Over deze wijziging is al beslist.',
    'not-rejected': 'Deze wijziging is niet (meer) afgewezen.',
    'no-reason': 'Geef een reden; de maker ziet hem.',
    'stale-tab': 'Dit bord is in een ander tabblad gewijzigd. Herlaad eerst de pagina.',
  };

  // Na een beslissing: naar de volgende open wijziging, anders naar de kop van
  // het blok; is het blok weg, dan naar het venster of het tabblad Agenda.
  function focusAfterReview() {
    const doel = root.querySelector('[data-action="confirm-change"]:not([aria-disabled]), [data-action="revert-change"]:not([aria-disabled])')
      || document.getElementById('confirm-kop')
      || root.querySelector('.modal')
      || root.querySelector('[data-view="agenda"]');
    if (doel) doel.focus();
  }

  // De knoppen status, eigenaar en betrokkenen in de kopregel van een detailscherm.
  const QUICK_UPDATE = {
    theme: ObeyaData.updateTheme,
    objective: ObeyaData.updateObjective,
    measurableResult: ObeyaData.updateMeasurableResult,
    project: ObeyaData.updateProject,
    action: ObeyaData.updateAction,
  };

  // De statusregel van de kaart Koppelingen staat leeg in het venster; de
  // melding komt er pas ná het tekenen in, anders lezen schermlezers hem niet
  // voor (review UX-ontwerper).
  function meldKoppeling(tekst) {
    setTimeout(() => {
      const regel = document.getElementById('relations-status');
      if (regel) regel.textContent = tekst;
    }, 50);
  }

  // Organogram: na openklappen de nieuwe briefjes in beeld schuiven. Ze staan
  // vaak net onder de rand, en het muiswiel zoomt in plaats van te schuiven.
  function showOpenedChildren(id) {
    requestAnimationFrame(() => {
      const knop = root.querySelector(`.og-toggle[data-id="${CSS.escape(id)}"]`);
      const vp = root.querySelector('.canvas-viewport');
      const kinderen = knop && knop.closest('.og-node') && knop.closest('.og-node').querySelector(':scope > .og-children');
      if (!kinderen || !vp) return;
      const v = vp.getBoundingClientRect();
      const k = kinderen.getBoundingClientRect();
      const t = knop.getBoundingClientRect();
      if (k.bottom > v.bottom) vp.scrollTop += Math.min(k.bottom - v.bottom + 24, t.top - v.top - 24);
      if (k.left < v.left || k.right > v.right) vp.scrollLeft += (k.left + k.width / 2) - (v.left + v.width / 2);
      knop.focus({ preventScroll: true });
    });
  }

  function openChipName() {
    const sel = ObeyaState.getSelection();
    return (sel && sel.context && sel.context.chip) || null;
  }

  function closeChip() {
    const naam = openChipName();
    if (!naam) return false;
    ObeyaState.updateSelectionContext({ chip: null });
    const knop = document.getElementById(`chip-${naam}`);
    if (knop) knop.focus();
    return true;
  }

  function kiesEigenaar(optie) {
    const pop = optie.closest('#chip-panel-owner');
    if (!pop) return;
    const fn = QUICK_UPDATE[pop.dataset.type];
    const waarde = optie.dataset.ownerValue;
    if (fn) ObeyaState.mutate((ds) => fn(ds, pop.dataset.id, { owner: waarde }), 'eigenaar aangepast');
    closeChip();
  }

  // Zoeken in de keuzelijst: opties die niet passen verbergen, de eerste
  // passende actief maken (aria-activedescendant).
  function zichtbareOpties() {
    return Array.from(root.querySelectorAll('#combo-owner-list [role="option"]')).filter((o) => !o.hidden);
  }
  function maakActief(veld, optie) {
    root.querySelectorAll('#combo-owner-list .combo__option--active').forEach((o) => o.classList.remove('combo__option--active'));
    if (optie) { optie.classList.add('combo__option--active'); optie.scrollIntoView({ block: 'nearest' }); }
    veld.setAttribute('aria-activedescendant', optie ? optie.id : '');
  }
  function filterEigenaren(veld) {
    const q = veld.value.trim().toLowerCase();
    root.querySelectorAll('#combo-owner-list [role="option"]').forEach((o) => { o.hidden = !!q && !o.textContent.toLowerCase().includes(q); });
    root.querySelectorAll('#combo-owner-list .combo__group').forEach((g) => {
      let n = g.nextElementSibling; let zicht = false;
      while (n && !n.classList.contains('combo__group')) { if (!n.hidden) zicht = true; n = n.nextElementSibling; }
      g.hidden = !zicht;
    });
    maakActief(veld, zichtbareOpties()[q ? 0 : -1] || null);
  }

  function focusPersonButton(naam) {
    const knop = Array.from(root.querySelectorAll('.item-list__row--person [data-action="edit-person"]')).find((b) => b.dataset.owner === naam);
    if (knop) knop.focus();
  }

  // Een eigen pictogram: verkleind tot 64 × 64 en als PNG in het bord bewaard.
  function readFaviconFile(file) {
    if (!file) return;
    if (!/^image\/(png|jpeg|gif|webp)$/.test(file.type) || file.size > 2000000) {
      alert('Kies een PNG, JPG, GIF of WebP van hooguit 2 MB.');
      return;
    }
    const lezer = new FileReader();
    lezer.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        const schaal = Math.min(64 / img.width, 64 / img.height);
        const w = img.width * schaal;
        const h = img.height * schaal;
        ctx.drawImage(img, (64 - w) / 2, (64 - h) / 2, w, h);
        const dataUrl = canvas.toDataURL('image/png');
        // Nog niet bewaren: eerst een voorbeeld, en pas bij Opslaan in het bord.
        if (dataUrl.length > ObeyaData.FAVICON_MAX) { alert('Deze afbeelding is na verkleinen nog te groot voor een pictogram.'); return; }
        document.getElementById('f-favicon-data').value = dataUrl;
        const radio = root.querySelector('.modal input[name="favicon"][value="custom"]');
        if (radio) radio.checked = true;
        const voorbeeld = root.querySelector('[data-favicon-preview="custom"]');
        if (voorbeeld) voorbeeld.innerHTML = `<img src="${dataUrl}" width="32" height="32" alt=""><img src="${dataUrl}" width="16" height="16" alt="">`;
      };
      img.onerror = () => alert('Deze afbeelding kon niet worden gelezen.');
      img.src = lezer.result;
    };
    lezer.readAsDataURL(file);
  }

  function readInvolved() {
    return Array.from(root.querySelectorAll('.modal [data-involved]:checked')).map((i) => i.value);
  }

  // Zonder principes op het bord staat er geen keuze in het formulier; dan
  // blijft het veld van het item ongemoeid.
  function withPrinciples(fields) {
    if (root.querySelector('.modal [data-principle-picker]')) {
      fields.principleIds = Array.from(root.querySelectorAll('.modal [data-principle]:checked')).map((i) => i.value);
    }
    return fields;
  }

  function saveTheme(id) {
    const keuze = root.querySelector('.modal input[name="theme-color"]:checked');
    const color = keuze ? (keuze.value === 'custom' ? val('f-theme-color-custom') : keuze.value) : undefined;
    const fields = { name: val('f-name').trim(), description: val('f-description').trim(), owner: val('f-owner').trim(), involved: readInvolved(), color };
    if (!fields.name) { alert('Geef het thema een naam.'); return; }
    let entity;
    ObeyaState.mutate((ds) => {
      entity = id ? ObeyaData.updateTheme(ds, id, fields) : ObeyaData.createTheme(ds, fields);
    });
    ObeyaState.select('theme', entity.id, 'view');
  }

  // Een regel uit een formulier halen (principe, kader, randvoorwaarde): pas
  // Opslaan bewaart het. Het id van een bestaande regel komt op de fieldset
  // of het blok (data-removed), zodat Opslaan weet wat weg moet. De focus
  // naar de volgende regel, of anders naar "+ Nog een".
  function weghalenUitFormulier(rij, id) {
    if (!rij) return;
    const blok = rij.closest('fieldset, details');
    if (id && blok) blok.dataset.removed = `${blok.dataset.removed || ''} ${id}`.trim();
    let volgende = rij.nextElementSibling;
    while (volgende && !volgende.querySelector('input')) volgende = volgende.nextElementSibling;
    const doel = (volgende && volgende.querySelector('input'))
      || (blok && blok.querySelector('[data-action^="add-"][data-action$="-row"]'));
    rij.remove();
    if (doel) doel.focus();
  }

  // De ids die een formulierblok liet weghalen.
  function weggehaald(blok) {
    return blok && blok.dataset.removed ? blok.dataset.removed.split(' ').filter(Boolean) : [];
  }

  // Een link die geen webadres is, of een regel met een link maar zonder
  // tekst: melden, het veld in beeld, en niets bewaren (idee 126).
  // rows: de regels; naamVeld(rij): het veld dat verplicht is zodra er iets
  // anders in de regel staat; naamZin: wat de melding dan zegt.
  function invalidRow(rows, naamVeld, naamZin) {
    for (const rij of rows) {
      const link = rij.querySelector('input[type="url"]');
      const naam = naamVeld(rij);
      if (link && ObeyaData.normalizeUrl(link.value) === null) {
        alert('Een link moet een webadres zijn, bijvoorbeeld https://www.voorbeeld.nl.');
        link.focus();
        return true;
      }
      const rest = Array.from(rij.querySelectorAll('input')).filter((i) => i !== naam && i.value.trim());
      if (naam && !naam.value.trim() && rest.length) {
        alert(naamZin);
        naam.focus();
        return true;
      }
    }
    return false;
  }

  function readConditionRows() {
    return Array.from(root.querySelectorAll('.modal [data-condition-row]')).map((rij) => {
      const veld = (k) => (rij.querySelector(`[data-condition-field="${k}"]`) || {}).value || '';
      return { id: rij.dataset.conditionId || null, text: veld('text'), holder: veld('holder'), url: veld('url') };
    });
  }

  function saveObjective(id, defaultThemeId) {
    const themeIds = Array.from(document.querySelectorAll('[data-theme-toggle]:checked')).map((i) => i.value);
    if (themeIds.length === 0) { alert('Koppel het doel aan minstens één strategisch thema.'); return; }
    const fields = withPrinciples({ title: val('f-title').trim(), description: val('f-description').trim(), owner: val('f-owner').trim(), involved: readInvolved(), themeIds });
    if (!fields.title) { alert('Geef het doel een titel.'); return; }
    const metRandvoorwaarden = !!root.querySelector('.modal .conditions-picker');
    if (metRandvoorwaarden && invalidRow(root.querySelectorAll('.modal [data-condition-row]'), (r) => r.querySelector('[data-condition-field="text"]'), 'Vul bij elke randvoorwaarde met een link of "ligt bij" ook de randvoorwaarde zelf in.')) return;
    const randvoorwaarden = metRandvoorwaarden ? readConditionRows() : null;
    // Alleen wat het formulier liet zien, kan weg: een randvoorwaarde die
    // intussen binnenkwam, blijft staan (review data-guardian).
    const picker = root.querySelector('.modal .conditions-picker');
    const getoond = picker && picker.dataset.shownConditions ? picker.dataset.shownConditions.split(' ').filter(Boolean) : [];
    let entity;
    ObeyaState.mutate((ds) => {
      entity = id ? ObeyaData.updateObjective(ds, id, fields) : ObeyaData.createObjective(ds, defaultThemeId || themeIds[0], fields);
      if (randvoorwaarden) ObeyaData.setConditions(ds, entity.id, randvoorwaarden, { shown: getoond });
    });
    ObeyaState.select('objective', entity.id, 'view');
  }

  // Meerdere meetbare resultaten tegelijk (idee 84): in één stap, dus ook in
  // één keer ongedaan te maken.
  function saveBulkResults(objectiveId) {
    const namen = ObeyaData.splitResultNames(val('f-bulk-names'));
    const shared = { owner: val('f-owner').trim(), periodYear: val('f-period-year').trim() || null, periodQuarter: val('f-period-quarter') || null };
    const doel = ObeyaData.findObjective(ObeyaState.getDataset(), objectiveId);
    const bestaand = new Set((doel ? doel.measurableResults : []).map((m) => String(m.name).trim().toLowerCase()));
    const nieuw = namen.filter((n) => !bestaand.has(n.toLowerCase()));
    if (!nieuw.length) {
      alert(namen.length ? 'Deze meetbare resultaten staan al bij dit doel.' : 'Vul minstens één meetbaar resultaat in, één per regel.');
      const veld = document.getElementById('f-bulk-names');
      if (veld) veld.focus();
      return;
    }
    ObeyaState.mutate((ds) => ObeyaData.addMeasurableResults(ds, objectiveId, namen, shared),
      `${nieuw.length} ${nieuw.length === 1 ? 'meetbaar resultaat' : 'meetbare resultaten'} toegevoegd`);
    ObeyaState.select('objective', objectiveId, 'view');
  }

  // In bulk wijzigen in Samenhang (idee 89).
  let bulkPijltjes = false;
  function applyBulkSelect(el) {
    bulkPijltjes = false;
    const waarde = el.value;
    if (!waarde) return;
    if (el.dataset.bulk === 'status') {
      const label = el.options[el.selectedIndex].text.replace(/ \(.*\)$/, '');
      applyBulk({ status: waarde }, `op ${label}`);
    } else {
      const naam = waarde === '__geen__' ? '' : waarde;
      applyBulk({ owner: naam }, naam ? `eigenaar ${naam}` : 'zonder eigenaar');
    }
    const veld = document.getElementById(el.id);
    if (veld) veld.focus();
  }
  root.addEventListener('keydown', (e) => {
    if (e.target.id === 'combo-owner-search' && ['ArrowDown', 'ArrowUp', 'Enter', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      const opties = zichtbareOpties();
      const nu = opties.findIndex((o) => o.classList.contains('combo__option--active'));
      if (e.key === 'Enter') { if (opties[nu]) kiesEigenaar(opties[nu]); return; }
      const volgende = e.key === 'Home' ? 0 : e.key === 'End' ? opties.length - 1 : e.key === 'ArrowDown' ? Math.min(opties.length - 1, nu + 1) : Math.max(0, nu - 1);
      maakActief(e.target, opties[volgende] || null);
      return;
    }
    if (!e.target.matches || !e.target.matches('[data-bulk]')) return;
    if (['ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.key)) bulkPijltjes = true;
    else if (e.key === 'Enter' && bulkPijltjes) { e.preventDefault(); applyBulkSelect(e.target); }
  });
  root.addEventListener('focusout', (e) => {
    if (bulkPijltjes && e.target.matches && e.target.matches('[data-bulk]')) applyBulkSelect(e.target);
  });

  function selectedItems() {
    return ObeyaState.getCanvasState().selected.map((k) => { const i = k.indexOf(':'); return { type: k.slice(0, i), id: k.slice(i + 1) }; });
  }

  function applyBulk(change, wat) {
    const items = selectedItems();
    if (!items.length) return;
    let r = null;
    ObeyaState.mutate((d) => { r = ObeyaData.bulkEdit(d, items, change); }, `${items.length} items: ${wat}`);
    const melding = r.changed
      ? `${r.changed} ${r.changed === 1 ? 'item' : 'items'} ${wat}${r.skipped ? `; ${r.skipped} niet, want die soort kent deze status niet` : ''}.`
      : 'Niets gewijzigd: de gekozen items kennen deze status niet.';
    ObeyaState.setCanvasSelected(ObeyaState.getCanvasState().selected, melding, r.changed > 0);
  }

  // Meerdere acties bij een meetbaar resultaat (idee 86), in één stap.
  function saveBulkActions(mrId) {
    const namen = ObeyaData.splitResultNames(val('f-bulk-names'));
    const ds = ObeyaState.getDataset();
    const mr = ObeyaData.findMeasurableResult(ds, mrId);
    const doel = mr && ObeyaData.findObjective(ds, mr.objectiveId);
    const bestaand = new Set(doel ? ObeyaData.contributingItems(doel, mrId).actions.map((a) => String(a.title).trim().toLowerCase()) : []);
    const nieuw = namen.filter((n) => !bestaand.has(n.toLowerCase()));
    if (!nieuw.length) {
      alert(namen.length ? 'Deze acties hangen al aan dit resultaat.' : 'Vul minstens één actie in, één per regel.');
      const veld = document.getElementById('f-bulk-names');
      if (veld) veld.focus();
      return;
    }
    ObeyaState.mutate((d) => ObeyaData.addActionsToResult(d, mrId, namen), `${nieuw.length} ${nieuw.length === 1 ? 'actie' : 'acties'} toegevoegd`);
    ObeyaState.select('measurableResult', mrId, 'view');
  }

  function saveMeasurableResult(id, objectiveId, linkProjectId) {
    const fields = {
      name: val('f-name').trim(),
      doneCriterion: val('f-done-criterion').trim(),
      periodYear: val('f-period-year').trim(),
      periodQuarter: val('f-period-quarter'),
      owner: val('f-owner').trim(),
      involved: readInvolved(),
      status: val('f-status'),
      inTeamPlan: !!document.getElementById('f-team-plan').checked,
      monitoringText: val('f-monitoring-text').trim(),
      valueCurrent: val('f-value-current').trim(),
      valueTarget: val('f-value-target').trim(),
      valueDate: val('f-value-date'),
    };
    // Een nieuwe waarde zonder nieuwe peildatum: de peildatum wordt vandaag.
    const veldWas = document.getElementById('f-value-current');
    if (fields.valueCurrent && veldWas && fields.valueCurrent !== veldWas.dataset.valueWas && (!fields.valueDate || fields.valueDate === (ObeyaData.findMeasurableResult(ObeyaState.getDataset(), id || '') || {}).valueDate)) {
      fields.valueDate = new Date().toISOString().slice(0, 10);
    }
    if (!fields.name) { alert('Geef het meetbare resultaat een naam.'); return; }
    const uitstel = id ? uitstelVraag('measurableResult', id, fields) : { reden: '' };
    if (!uitstel) return;
    let entity;
    ObeyaState.mutate((ds) => {
      entity = id ? ObeyaData.updateMeasurableResult(ds, id, fields) : ObeyaData.createMeasurableResult(ds, objectiveId, fields);
      if (id) uitstelNotitie(ds, id, uitstel);
      // Aangemaakt vanuit een project: in dezelfde stap koppelen, zodat één
      // keer ongedaan maken beide terugdraait.
      const project = !id && linkProjectId ? ObeyaData.findProject(ds, linkProjectId) : null;
      if (project) {
        ObeyaData.updateProject(ds, project.id, {
          measurableResultIds: [...(project.measurableResultIds || []), entity.id],
          noMeasurableResultNeeded: false,
        });
      }
    });
    if (!id && linkProjectId) { ObeyaState.select('project', linkProjectId, 'view'); return; }
    ObeyaState.select('measurableResult', entity.id, 'view');
  }

  // Leest het projectformulier uit; null (met melding) als het niet klopt.
  function readProjectForm() {
    const yearRaw = val('f-period-year').trim();
    const quarterRaw = val('f-period-quarter');
    const fields = {
      name: val('f-name').trim(),
      description: val('f-description').trim(),
      owner: val('f-owner').trim(),
      involved: readInvolved(),
      status: val('f-status'),
      periodYear: yearRaw ? parseInt(yearRaw, 10) : null,
      periodQuarter: quarterRaw ? parseInt(quarterRaw, 10) : null,
      inTeamPlan: !!document.getElementById('f-team-plan').checked,
      monitoringText: val('f-monitoring-text').trim(),
      measurableResultIds: Array.from(document.querySelectorAll('[data-mr-toggle]:checked')).map((i) => i.value),
      workType: val('f-work-type'),
      noMeasurableResultNeeded: !!document.getElementById('f-no-mr-needed').checked,
    };
    // Alleen als het blok er staat: anders blijven bestaande bijdragen elders ongemoeid.
    const elders = document.querySelector('[data-elsewhere-list]');
    fields.elsewhere = elders ? {
      add: Array.from(elders.querySelectorAll('[data-mr-elsewhere]:checked')).map((i) => i.value),
      remove: Array.from(elders.querySelectorAll('[data-mr-elsewhere]:not(:checked)')).map((i) => i.value),
    } : null;
    withPrinciples(fields);
    if (!fields.name) { alert('Geef het project een naam.'); return null; }
    return fields;
  }

  function saveProject(id, objectiveId) {
    const fields = readProjectForm();
    if (!fields) return;
    let entity;
    const { elsewhere, ...rest } = fields;
    const uitstel = id ? uitstelVraag('project', id, rest) : { reden: '' };
    if (!uitstel) return;
    ObeyaState.mutate((ds) => {
      entity = id ? ObeyaData.updateProject(ds, id, rest) : ObeyaData.createProject(ds, objectiveId, rest);
      if (id) uitstelNotitie(ds, id, uitstel);
      if (entity && elsewhere) ObeyaData.setContributionsElsewhere(ds, entity.id, elsewhere);
    });
    ObeyaState.select('project', entity.id, 'view');
  }

  // Vanuit het projectformulier een meetbaar resultaat voor het doel
  // toevoegen: eerst wat er in het formulier staat opslaan (anders gaat het
  // verloren), dan het nieuwe resultaat maken dat na opslaan aan dit project
  // gekoppeld wordt. Zonder deze route liep "nog te koppelen" dood op een
  // doel zonder meetbare resultaten.
  function newMeasurableResultForProject(target) {
    const fields = readProjectForm();
    if (!fields) return;
    const projectId = target.dataset.projectId;
    ObeyaState.mutate((ds) => ObeyaData.updateProject(ds, projectId, fields), 'project bewerken');
    ObeyaState.select('measurableResult', null, 'new', { objectiveId: target.dataset.objectiveId, linkProjectId: projectId });
  }

  function saveAction(id, objectiveId) {
    const projectId = val('f-project') || null;
    const fields = {
      title: val('f-title').trim(),
      description: val('f-description').trim(),
      owner: val('f-owner').trim(),
      involved: readInvolved(),
      status: val('f-status'),
      dueDate: val('f-due-date') || null,
      projectId,
      measurableResultId: val('f-measurable-result') || null,
    };
    if (!fields.title) { alert('Geef de actie een titel.'); return; }
    const uitstel = id ? uitstelVraag('action', id, fields) : { reden: '' };
    if (!uitstel) return;
    let entity;
    ObeyaState.mutate((ds) => {
      entity = id ? ObeyaData.updateAction(ds, id, fields) : ObeyaData.createAction(ds, objectiveId, projectId, fields);
      if (id) uitstelNotitie(ds, id, uitstel);
    });
    ObeyaState.select('action', entity.id, 'view');
  }

  // -----------------------------------------------------------------------
  // Git-databackend (idee 4+49, zie js/git-backend.js)
  // -----------------------------------------------------------------------

  function saveGitConfig() {
    const rememberEl = document.getElementById('f-git-remember');
    const fields = {
      owner: val('f-git-owner'),
      repo: val('f-git-repo'),
      branch: val('f-git-branch'),
      path: val('f-git-path'),
      token: val('f-git-token'),
      remember: !!(rememberEl && rememberEl.checked),
    };
    if (!fields.owner || !fields.repo || !fields.token) {
      alert('Vul in elk geval eigenaar, repo en token in.');
      return;
    }
    if (ObeyaState.boardSwitchNeedsConfirm(fields.owner, fields.repo)) {
      const nu = ObeyaGitBackend.getSettings();
      if (!confirmDialog(`Je hebt wijzigingen die nog niet met ${nu.owner}/${nu.repo} gedeeld zijn. Stap je nu over naar ${fields.owner}/${fields.repo}, dan kun je die kwijtraken. Deel ze eerst, of exporteer het bord. Toch overstappen?`)) return;
    }
    ObeyaState.saveGitConfig(fields);
    ObeyaState.testGitConnection();
  }

  // Ophalen voegt samen met wat je zelf nog niet deelde. Alleen de eerste
  // keer, als het teambord een bord met eigen werk vervangt (bijv. wat je in
  // de voorbeelddata hebt aangepast), vraagt het eerst om bevestiging.
  // --- beoordelingsronde -----------------------------------------------
  // Keuzelijsten slaan meteen op; tekstvelden bij elke stap, bij sluiten en
  // bij Enter (zie de change-handler voor het waarom).
  function commitReviewField(input) {
    const { type, id, reviewField } = input.dataset;
    const found = ObeyaData.findAny(ObeyaState.getDataset(), id);
    if (!found || String(found.entity[reviewField] ?? '') === input.value.trim()) return;
    const fn = { measurableResult: ObeyaData.updateMeasurableResult, project: ObeyaData.updateProject }[type];
    // Jaar en kwartaal samen (review data-guardian): anders telt een
    // verschuiving van 2026 Q2 naar 2027 Q4 als twee keer uitstel, met een
    // tussenstand die niemand koos.
    const periode = ['periodYear', 'periodQuarter'].includes(reviewField);
    const jaarVeld = document.getElementById('rv-year');
    const kwartaalVeld = document.getElementById('rv-quarter');
    const velden = periode && jaarVeld && kwartaalVeld
      ? { periodYear: jaarVeld.value.trim(), periodQuarter: kwartaalVeld.value.trim() }
      : { [reviewField]: input.value.trim() };
    const uitstel = periode ? uitstelVraag(type, id, velden) : { reden: '' };
    // Geannuleerd: de velden terug naar wat er stond.
    if (!uitstel) {
      if (periode && jaarVeld && kwartaalVeld) {
        jaarVeld.value = String(found.entity.periodYear ?? '');
        kwartaalVeld.value = String(found.entity.periodQuarter ?? '');
      } else input.value = String(found.entity[reviewField] ?? '');
      return;
    }
    if (fn) ObeyaState.mutate((ds) => { fn(ds, id, velden); uitstelNotitie(ds, id, uitstel); }, 'beoordelingsronde');
  }

  function flushReviewFields() {
    const sel = ObeyaState.getSelection();
    if (!sel || sel.type !== 'reviewRound') return;
    root.querySelectorAll('[data-review-field]').forEach(commitReviewField);
    const note = document.getElementById('rv-note');
    if (note && note.value.trim()) addReviewNote(note.value);
  }

  function addReviewNote(text) {
    const author = val('rv-note-author');
    if (author) H.setLastAuthor(author);
    ObeyaState.reviewAddNote(text, author);
  }

  // Na een stap staat de focus op het eerste veld van het volgende item, zodat
  // je met het toetsenbord meteen verder kunt.
  function focusReviewItem() {
    const el = document.getElementById('rv-status') || document.getElementById('rv-owner') || document.getElementById('rv-next')
      || root.querySelector('.modal .btn--primary');
    if (el) el.focus();
  }

  function reviewStep(outcome) {
    flushReviewFields();
    const res = ObeyaState.reviewAdvance(outcome);
    if (res.ok) focusReviewItem();
    else if (res.error === 'reason-required') { const n = document.getElementById('rv-note'); if (n) n.focus(); }
  }

  async function handleGitPull() {
    const result = await ObeyaState.pullFromGit({
      confirmReplace: (n) => confirmDialog(`Je haalt voor het eerst de teamdata op. Die vervangt het bord in deze browser, inclusief ${n === 1 ? '1 eigen wijziging' : `${n} eigen wijzigingen`} (bijvoorbeeld in de voorbeelddata). Die gaan niet mee naar het team.\n\nWil je ze bewaren? Kies Annuleren en exporteer eerst.\n\nDoorgaan met ophalen?`),
    });
    if (!result.ok && !['needs-resolution', 'cancelled'].includes(result.error)) alert('Ophalen mislukt: ' + H.gitErrorMessage(result.error, result.detail));
    // De stukken komen mee met de teamdata (idee 54).
    if (result.ok) ObeyaState.fetchDocuments();
  }

  async function handleResolveMerge(form) {
    const choices = {};
    form.querySelectorAll('input[type="radio"]:checked').forEach((r) => { choices[r.dataset.conflictId] = r.value; });
    const result = await ObeyaState.resolvePendingMerge(choices);
    if (!result.ok && result.error !== 'needs-resolution') alert('Samenvoegen mislukt: ' + H.gitErrorMessage(result.error, result.detail));
  }

  async function handleGitPush() {
    // Eerst zeker weten wie er deelt, zodat niemand ongemerkt op naam van
    // een ander token commit. Alleen stoppen als dat onbekend blijft
    // (ongeldig token, geen netwerk); een ontbrekend bestand lost delen
    // juist op, en andere repo-fouten meldt de poging zelf.
    let identity = ObeyaState.getGitIdentity();
    if (!identity) {
      const test = await ObeyaState.testGitConnection();
      identity = ObeyaState.getGitIdentity();
      if (!identity) {
        alert('Delen mislukt: ' + H.gitErrorMessage(test.error, test.detail));
        return;
      }
    }
    if (!ObeyaState.hasGitBase()) {
      alert(H.gitErrorMessage('pull-first'));
      return;
    }
    if (!ObeyaState.hasUnsharedChanges()) {
      await ObeyaState.pushToGit('');
      return;
    }
    const who = identity.name !== identity.login ? `${identity.name} (@${identity.login})` : `@${identity.login}`;
    const message = window.prompt(`Je deelt als ${who}.\n\nKorte omschrijving van je wijziging (komt in de geschiedenis van het team):`, '');
    if (message === null) return; // geannuleerd
    const result = await ObeyaState.pushToGit(message.trim() || 'Wijziging via Obeya-bord');
    if (!result.ok && result.error !== 'needs-resolution') alert('Delen mislukt: ' + H.gitErrorMessage(result.error, result.detail));
  }

  function handleSave(target) {
    const type = target.dataset.type;
    const id = target.dataset.id || null;
    if (type === 'theme') return saveTheme(id);
    if (type === 'objective') return saveObjective(id, target.dataset.themeId);
    if (type === 'measurableResult') return saveMeasurableResult(id, target.dataset.objectiveId, target.dataset.linkProjectId);
    if (type === 'project') return saveProject(id, target.dataset.objectiveId);
    if (type === 'action') return saveAction(id, target.dataset.objectiveId);
  }

  const DELETE_FNS = {
    theme: ObeyaData.deleteTheme,
    objective: ObeyaData.deleteObjective,
    measurableResult: ObeyaData.deleteMeasurableResult,
    project: ObeyaData.deleteProject,
    action: ObeyaData.deleteAction,
  };

  const ENTITY_NAMES = {
    theme: 'thema',
    objective: 'doel',
    measurableResult: 'meetbaar resultaat',
    project: 'project',
    action: 'actie',
  };

  const DELETE_LABELS = {
    theme: 'dit strategische thema (doelen die alleen hieraan hangen verdwijnen mee; doelen die ook bij een ander thema horen blijven bestaan)',
    objective: 'dit doel (inclusief meetbare resultaten, projecten en acties eronder)',
    measurableResult: 'dit meetbare resultaat',
    project: 'dit project (inclusief de acties eronder)',
    action: 'deze actie',
  };

  // After deleting a leaf item, land back on its parent's detail view
  // instead of just closing the modal, so the user keeps their place on
  // the board. Look the parent up before deleting since the entity (and
  // its parent references) won't exist anymore afterwards.
  function parentSelectionOf(dataset, type, id) {
    if (type === 'objective') {
      const theme = ObeyaData.findObjectiveOwnerTheme(dataset, id);
      return theme ? { type: 'theme', id: theme.id } : null;
    }
    if (type === 'measurableResult') {
      const mr = ObeyaData.findMeasurableResult(dataset, id);
      return mr ? { type: 'objective', id: mr.objectiveId } : null;
    }
    if (type === 'project') {
      const project = ObeyaData.findProject(dataset, id);
      return project ? { type: 'objective', id: project.objectiveId } : null;
    }
    if (type === 'action') {
      const action = ObeyaData.findAction(dataset, id);
      if (!action) return null;
      return action.projectId ? { type: 'project', id: action.projectId } : { type: 'objective', id: action.objectiveId };
    }
    return null; // theme has no owning parent to return to
  }

  function handleDelete(type, id) {
    const fn = DELETE_FNS[type];
    if (!fn) return;
    if (!confirmDialog(`Weet je zeker dat je ${DELETE_LABELS[type] || 'dit item'} wilt verwijderen? Dit kan niet ongedaan worden gemaakt.`)) return;
    const parent = parentSelectionOf(ObeyaState.getDataset(), type, id);
    ObeyaState.mutate((ds) => fn(ds, id), `${ENTITY_NAMES[type] || 'item'} verwijderen`);
    if (parent) ObeyaState.select(parent.type, parent.id, 'view');
    else ObeyaState.closeSelection();
  }

  function handleCancelEdit(target) {
    const type = target.dataset.type;
    const id = target.dataset.id;
    if (id) { ObeyaState.select(type, id, 'view'); return; }
    // cancelling a "new" form: fall back to the closest sensible parent view
    if (target.dataset.projectId) { ObeyaState.select('project', target.dataset.projectId, 'view'); return; }
    if (target.dataset.objectiveId) { ObeyaState.select('objective', target.dataset.objectiveId, 'view'); return; }
    if (target.dataset.themeId) { ObeyaState.select('theme', target.dataset.themeId, 'view'); return; }
    ObeyaState.closeSelection();
  }

  // Het item waarmee een venster werd geopend: daar gaat de focus na het
  // sluiten weer heen (review UX-designer), ook na Vorige of de terugknop.
  let vensterOpener = null;

  function handleOpen(raw) {
    if (!ObeyaState.getSelection()) vensterOpener = raw;
    const idx = raw.indexOf(':');
    const type = idx === -1 ? raw : raw.slice(0, idx);
    const id = idx === -1 ? '' : raw.slice(idx + 1);
    if (!type) { ObeyaState.closeSelection(); return; }
    ObeyaState.select(type, id, 'view');
  }

  function handleImportFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = ObeyaData.parseImport(String(reader.result));
      if (!parsed.ok) {
        alert('Import mislukt:\n\n' + parsed.errors.join('\n'));
        return;
      }
      if (!confirmDialog('Dit vervangt de huidige Obeya-data in de app. De huidige data ga je kwijt tenzij je die eerst hebt geëxporteerd. Doorgaan met importeren?')) {
        return;
      }
      const applied = ObeyaState.applyImportedDataset(parsed.dataset, file.name);
      if (!applied.ok) {
        const reden = applied.error ? applied.error.message : (applied.errors || []).join('\n');
        alert('Import mislukt: het bestand kon niet worden toegepast.\n\n' + reden + '\n\nJe huidige data is ongewijzigd gebleven.');
        return;
      }
      // Wat er bij het inlezen is bijgewerkt (ontbrekende lijsten, een oude
      // veldnaam) hoort de gebruiker te weten — stil repareren is net zo
      // misleidend als stil kapotgaan.
      const warnings = parsed.warnings || [];
      alert(warnings.length
        ? 'Import geslaagd. Het bestand is op deze punten bijgewerkt:\n\n- ' + warnings.join('\n- ')
        : 'Import geslaagd.');
    };
    reader.onerror = () => alert('Kon het bestand niet lezen.');
    reader.readAsText(file);
  }

  // -----------------------------------------------------------------------
  // Delegated event handling
  // -----------------------------------------------------------------------

  root.addEventListener('click', (e) => {
    // Een eigenaar kiezen in de keuzelijst met zoeken (detailscherm).
    const ownerOptie = e.target.closest('[data-owner-value]');
    if (ownerOptie) { kiesEigenaar(ownerOptie); return; }
    // Klikken buiten een open eigenschap (eigenaar, betrokken) sluit die.
    if (openChipName() && !e.target.closest('.prop--open')) closeChip();
    // Klikken buiten een open filtermenu sluit het.
    if (ObeyaState.getOpenFilterMenu() && !e.target.closest('.filter-menu')) ObeyaState.closeFilterMenu();
    // Zo ook het menu ⋯ in het detailscherm.
    const meer = root.querySelector('#more-menu[open]');
    if (meer && !e.target.closest('#more-menu')) meer.open = false;
    const plus = root.querySelector('.section-add[open]');
    if (plus && !e.target.closest('.section-add')) plus.open = false;
    // Theme picker checkboxes inside the objective edit form are purely
    // cosmetic until Save is pressed (their checked state is only read when
    // the form is submitted) — the browser handles the toggle natively and
    // CSS (:has()) reflects it, so no state/render round-trip is needed here.
    if (e.target.closest('.theme-opt')) return;

    // In de selectiestand van Samenhang: klikken op een kaart (niet op een
    // knop of link) vinkt hem aan of uit, een groter klikvlak dan het vakje.
    if (ObeyaState.getView() === 'canvas' && ObeyaState.getCanvasState().selecting && !e.target.closest('button, a, input, select, label, textarea')) {
      const kaart = e.target.closest('.cv-card, .cv-mr, .cv-action');
      const vakje = kaart && kaart.querySelector(':scope > .cv-card__head > .cv-select input, :scope > .cv-select input');
      if (vakje) { vakje.click(); return; }
    }
    const target = e.target.closest(
      '[data-action], [data-open], [data-view], [data-filter-theme], [data-filter-status], [data-filter-note-type], [data-close-overlay]'
    );
    if (!target) return;
    // De eerste bewuste handeling: pas daarna biedt de app aan om te installeren.
    ObeyaInstall.handeling();
    // Een regel in het menu van de telefoon: eerst het blad dicht, dan de
    // handeling. Opent die niets, dan gaat de focus terug naar de menuknop.
    if (target.classList.contains('menu-row')) {
      ObeyaState.closeSheet();
      setTimeout(() => {
        if (document.activeElement && document.activeElement !== document.body) return;
        const knop = document.getElementById('menu-btn');
        if (knop) knop.focus({ preventScroll: true });
      }, 0);
    }

    if (target.hasAttribute('data-close-overlay') && target === e.target) {
      closeModal();
      return;
    }

    if (target.dataset.view) {
      ObeyaState.setView(target.dataset.view);
      // Stukken de eerste keer vanzelf ophalen, als er een verbinding is.
      const docs = ObeyaState.getDocuments();
      if (target.dataset.view === 'documents' && docs.configured && !docs.fetchedAt && !docs.busy) ObeyaState.fetchDocuments();
      return;
    }
    if (target.dataset.filterTheme) {
      ObeyaState.toggleThemeFilter(target.dataset.filterTheme);
      return;
    }
    if (target.dataset.filterStatus) {
      ObeyaState.toggleStatusFilter(target.dataset.filterStatus);
      return;
    }
    if (target.dataset.filterNoteType) {
      ObeyaState.toggleNoteTypeFilter(target.dataset.filterNoteType);
      return;
    }
    if (target.dataset.open) {
      handleOpen(target.dataset.open);
      return;
    }

    const action = target.dataset.action;
    if (!action) return;

    switch (action) {
      case 'close-modal':
        closeModal();
        break;
      case 'clear-filters':
      case 'clear-filter': {
        if (action === 'clear-filters') ObeyaState.clearFilters();
        else ObeyaState.clearFilter(target.dataset.filterKey);
        // De knop die je gebruikte is na het opnieuw opbouwen weg; de focus naar
        // de kop van het filterblad, of anders naar de eerste filterknop die in
        // beeld is, zodat wie met het toetsenbord werkt niet bovenaan begint.
        const knop = [document.querySelector('.filter-bar--sheet-open #filter-sheet-title'), ...root.querySelectorAll('.filter-sheet-btn, .filter-menu__btn')]
          .find((el) => el && el.getClientRects().length);
        if (knop) knop.focus({ preventScroll: true });
        break;
      }
      case 'toggle-filter-menu': {
        const id = target.dataset.menu;
        ObeyaState.toggleFilterMenu(id);
        // De eerste keuze: bij Eigenaar de snelknoppen (Alleen ik, een groep)
        // als die er zijn, anders het eerste vinkje of rondje.
        const eerste = root.querySelector(`#fm-${id} .people-quick, #fm-${id} input`);
        if (eerste && ObeyaState.getOpenFilterMenu() === id) eerste.focus({ preventScroll: true });
        else { const knop = root.querySelector(`#fm-btn-${id}`); if (knop) knop.focus({ preventScroll: true }); }
        break;
      }
      case 'filter-all':
      case 'filter-none':
        ObeyaState.setFilterAll(target.dataset.filterKey, action === 'filter-all');
        break;
      // Het perspectief (idee 131): een groep of jezelf in één klik. Nog een
      // klik op dezelfde keuze toont weer iedereen.
      case 'filter-people': {
        const namen = (target.dataset.people || '').split('\n').filter(Boolean);
        const nu = ObeyaState.getFilters().people;
        const zelfde = nu && nu.size === namen.length && namen.every((n) => nu.has(n));
        ObeyaState.setPeopleFilter(zelfde ? [] : namen);
        break;
      }
      case 'new-theme':
        ObeyaState.select('theme', null, 'new', {});
        break;
      case 'new-objective':
        ObeyaState.openCanvasNode(target.dataset.canvasOpen);
        ObeyaState.select('objective', null, 'new', { themeId: target.dataset.themeId });
        break;
      case 'new-measurableResult':
        ObeyaState.openCanvasNode(target.dataset.canvasOpen);
        ObeyaState.select('measurableResult', null, 'new', { objectiveId: target.dataset.objectiveId });
        break;
      case 'bulk-measurableResults':
        ObeyaState.select('bulkResults', null, 'edit', { objectiveId: target.dataset.objectiveId, text: '' });
        { const veld = document.getElementById('f-bulk-names'); if (veld) veld.focus(); }
        break;
      case 'canvas-select-mode':
        ObeyaState.toggleCanvasSelecting();
        // Aan: de focus op het eerste vakje; uit: terug naar de knop Selecteren.
        if (ObeyaState.getCanvasState().selecting) { const eerste = root.querySelector('[data-canvas-select]'); if (eerste) eerste.focus(); }
        else { const knop = root.querySelector('.canvas-controls [data-action="canvas-select-mode"]'); if (knop) knop.focus(); }
        break;
      case 'bulk-undo':
        ObeyaState.undo();
        ObeyaState.setCanvasSelected(ObeyaState.getCanvasState().selected, 'Ongedaan gemaakt.');
        { const s = document.getElementById('bulk-status'); if (s) s.focus(); }
        break;
      case 'canvas-select-visible': {
        const zichtbaar = Array.from(root.querySelectorAll('[data-canvas-select]'), (i) => i.dataset.canvasSelect);
        ObeyaState.setCanvasSelected([...ObeyaState.getCanvasState().selected, ...zichtbaar], `${zichtbaar.length} in beeld geselecteerd`);
        break;
      }
      case 'canvas-select-none':
        ObeyaState.setCanvasSelected([], 'Selectie gewist');
        break;
      case 'bulk-flag':
        applyBulk({ flag: target.dataset.flag === 'on' }, target.dataset.flag === 'on' ? 'gemarkeerd voor bespreking' : 'markering weggehaald');
        break;
      case 'bulk-delete': {
        const items = selectedItems();
        if (!items.length) break;
        const ds = ObeyaState.getDataset();
        const namen = items.map((i) => (ObeyaData.describeItem(ds, i.id) || {}).label).filter(Boolean);
        const acties = items.filter((i) => i.type === 'project').reduce((n, i) => n + ((ObeyaData.findProject(ds, i.id) || { actions: [] }).actions || []).length, 0);
        const vraag = `${items.length} ${items.length === 1 ? 'item' : 'items'} verwijderen?\n\n${namen.slice(0, 8).join('\n')}${namen.length > 8 ? `\n… en nog ${namen.length - 8}` : ''}${acties ? `\n\nDe ${acties} ${acties === 1 ? 'actie' : 'acties'} onder de projecten gaan mee.` : ''}\n\nOngedaan maken kan daarna nog.`;
        if (!confirmDialog(vraag)) break;
        let r = null;
        ObeyaState.mutate((d) => { r = ObeyaData.bulkDelete(d, items); }, `${items.length} items verwijderd`);
        ObeyaState.setCanvasSelected([], `${r ? r.removed : 0} verwijderd.`, true);
        break;
      }
      case 'involved-group': {
        // Iedereen uit de groep aanvinken; staan ze al allemaal aan, dan weer uit.
        const namen = JSON.parse(target.dataset.names || '[]');
        const vakjes = Array.from(root.querySelectorAll('[data-involved]')).filter((i) => namen.includes(i.value));
        const allesAan = vakjes.length && vakjes.every((i) => i.checked);
        vakjes.forEach((i) => { i.checked = !allesAan; });
        // In het paneel achter de knop Betrokken slaat een vinkje meteen op:
        // één change-event bewaart alles wat nu is aangevinkt.
        if (vakjes.length && vakjes[0].closest('[data-quick-involved-panel]')) vakjes[0].dispatchEvent(new Event('change', { bubbles: true }));
        break;
      }
      case 'bulk-actions':
        ObeyaState.select('bulkResults', null, 'edit', { objectiveId: target.dataset.objectiveId, measurableResultId: target.dataset.mrId, text: '' });
        { const veld = document.getElementById('f-bulk-names'); if (veld) veld.focus(); }
        break;
      case 'cancel-bulk-results':
        if (target.dataset.mrId) ObeyaState.select('measurableResult', target.dataset.mrId, 'view');
        else ObeyaState.select('objective', target.dataset.objectiveId, 'view');
        break;
      case 'save-bulk-results':
        if (target.dataset.mrId) saveBulkActions(target.dataset.mrId);
        else saveBulkResults(target.dataset.objectiveId);
        break;
      case 'cancel-merge':
        ObeyaState.cancelPendingMerge();
        break;
      case 'merge-choose-all':
        root.querySelectorAll(`.merge-form input[type="radio"][value="${target.dataset.side}"]`).forEach((r) => { r.checked = true; });
        break;
      case 'open-doc':
        ObeyaState.openDocument(target.dataset.path);
        { const t = document.getElementById('doc-title'); if (t) t.focus(); }
        window.scrollTo(0, 0);
        break;
      case 'close-doc': {
        const pad = ObeyaState.getOpenDocument();
        ObeyaState.openDocument(null);
        const kaart = Array.from(root.querySelectorAll('[data-action="open-doc"]')).find((b) => b.dataset.path === pad);
        if (kaart) kaart.focus();
        break;
      }
      case 'start-rondleiding':
        ObeyaRondleiding.starten();
        break;
      case 'open-help': {
        // Zonder pagina: het hoofdstuk van de weergave waar je bent. De
        // scrollpositie van die weergave komt terug als je teruggaat.
        if (ObeyaState.getView() !== 'help') helpReturnScroll = window.scrollY;
        // Vanuit een venster (zoals de checklist van de beheerder): eerst het
        // venster dicht, anders opent Hulp eronder.
        if (target.closest('.modal') && ObeyaState.getSelection()) ObeyaState.closeSelection();
        const pagina = target.dataset.page || ObeyaHelpView.pageForView(ObeyaState.getView());
        ObeyaState.openHelp(pagina);
        const anker = target.dataset.anchor && document.getElementById(`h-${target.dataset.anchor}`);
        if (anker) {
          anker.setAttribute('tabindex', '-1');
          anker.focus();
          anker.scrollIntoView({ block: 'start' });
        } else {
          const t = document.getElementById('help-title');
          if (t) t.focus();
          window.scrollTo(0, 0);
        }
        break;
      }
      case 'close-help':
        closeHelp();
        break;
      case 'fetch-docs':
        ObeyaState.fetchDocuments();
        break;
      case 'open-review':
        ObeyaState.select('reviewRound', null, 'view', {});
        break;
      case 'review-next':
        reviewStep('done');
        break;
      case 'review-skip':
        reviewStep('skipped');
        break;
      case 'review-flag':
        reviewStep('flagged');
        break;
      case 'review-back':
        flushReviewFields();
        ObeyaState.reviewBack();
        focusReviewItem();
        break;
      case 'review-flag-skipped':
        ObeyaState.reviewFlagSkipped();
        break;
      case 'review-skipped-again':
        ObeyaState.startReview({ onlySkipped: true });
        focusReviewItem();
        break;
      case 'review-restart':
        ObeyaState.endReview();
        ObeyaState.select('reviewRound', null, 'view', {});
        break;
      case 'review-end':
        ObeyaState.endReview();
        break;
      case 'set-principle-filter': {
        // Nog een keer op hetzelfde principe klikken zet het filter weer uit.
        const id = target.dataset.principleId;
        ObeyaState.setPrincipleFilter(ObeyaState.getFilters().principle === id ? '' : id);
        break;
      }
      case 'add-principle-row': {
        // Alleen in het formulier: er verandert nog niets aan het bord, dus
        // ook niet opnieuw opbouwen (dan zou wat er al getypt is verdwijnen).
        target.insertAdjacentHTML('beforebegin', ObeyaModal.principleRowNew());
        const nieuw = target.previousElementSibling.querySelector('input');
        if (nieuw) nieuw.focus();
        break;
      }
      case 'add-framework-row': {
        // Alleen in het formulier, net als bij de principes.
        target.insertAdjacentHTML('beforebegin', ObeyaModal.frameworkRowNew());
        const nieuw = target.previousElementSibling.querySelector('input');
        if (nieuw) nieuw.focus();
        break;
      }
      case 'remove-framework': {
        // Alleen uit het formulier; Opslaan verwijdert het kader echt, en
        // Annuleren zet het terug. Zo blijft wat er verder getypt is staan
        // (review UX-designer: opnieuw opbouwen gooide het weg).
        weghalenUitFormulier(target.closest('.framework-row'), target.dataset.frameworkId);
        break;
      }
      case 'add-condition-row': {
        // Alleen in het formulier: pas Opslaan bewaart de randvoorwaarden.
        const rijen = target.parentElement.querySelector('.conditions-picker__rows');
        if (!rijen) break;
        rijen.insertAdjacentHTML('beforeend', ObeyaModal.conditionRow(null));
        const nieuw = rijen.lastElementChild.querySelector('input');
        if (nieuw) nieuw.focus();
        break;
      }
      case 'remove-condition-row':
        weghalenUitFormulier(target.closest('[data-condition-row]'));
        break;
      case 'print-deck':
        handlePrintDeck();
        break;
      case 'download-deck-pptx':
        ObeyaDeckPptx.download(ObeyaState.getDataset()).catch((err) => {
          console.error(err);
          alert('De PowerPoint kon niet worden gemaakt. Probeer het opnieuw, of maak de PDF.');
        });
        break;
      case 'print-preset': {
        // Alleen de vinkjes in het formulier; er verandert niets aan het bord.
        const gekozen = (target.dataset.sheets || '').split(',');
        root.querySelectorAll('.modal input[name="print-sheet"]').forEach((i) => { i.checked = gekozen.includes(i.value); });
        syncPrintThemeChoice();
        break;
      }
      case 'remove-principle': {
        // Net als bij de kaders: pas Opslaan verwijdert het principe.
        const ds = ObeyaState.getDataset();
        const id = target.dataset.principleId;
        const principle = ObeyaData.getPrinciples(ds).find((p) => p.id === id);
        if (!principle) break;
        const n = ObeyaData.countPrincipleUse(ds, id);
        if (n && !confirm(`Principe "${principle.name}" weghalen? Het staat nu op ${n} ${n === 1 ? 'doel of project' : 'doelen en projecten'}; daar verdwijnt het label als je opslaat.`)) break;
        weghalenUitFormulier(target.closest('.principle-row'), id);
        break;
      }
      case 'open-settings':
      case 'settings-section':
        openSettings(target.dataset.section);
        break;
      case 'manage-board':
        openSettings('board');
        break;
      case 'manage-display':
        openSettings('display');
        break;
      case 'reset-display':
        ObeyaState.mutate((ds) => ObeyaData.resetDisplaySettings(ds), 'weergave van de muur');
        ObeyaState.setCanvasDetail(null);
        break;
      case 'reload-page':
        window.location.reload();
        break;
      case 'reload-app':
        window.location.replace(ObeyaUpdate.adresVoorVerversen(window.location));
        break;
      case 'remove-demo-items':
        if (confirmDialog('De items uit de voorbeelddata uit dit bord verwijderen?\n\nWat je zelf hebt toegevoegd, blijft staan. Ongedaan maken kan.')) {
          ObeyaState.removeDemoItems();
        }
        break;
      case 'dismiss-demo-mix':
        ObeyaState.dismissDemoMix();
        break;
      case 'open-inbox':
        openInbox();
        break;
      case 'convert-item': {
        // Een doel dat een resultaat wordt, heeft een doel nodig om onder te
        // komen. Is er nog niets gekozen, dan zegt het scherm dat, en gaat de
        // focus naar de keuzelijst (advies UX-designer, 16 december 2026).
        const keuze = document.getElementById('f-convert-target');
        if (keuze && !keuze.value) { geenBestemming(keuze); break; }
        convertItem(target.dataset.type, target.dataset.id, keuze ? { objectiveId: keuze.value } : undefined, target.dataset.to);
        break;
      }
      case 'toggle-convert': {
        const sel = ObeyaState.getSelection();
        const open = !(sel && sel.context && sel.context.convert);
        ObeyaState.updateSelectionContext({ convert: open });
        const doel = open ? document.getElementById('convert-kop') : document.querySelector('#more-menu summary');
        if (doel) { doel.focus({ preventScroll: true }); doel.scrollIntoView({ block: open ? 'start' : 'nearest', behavior: 'smooth' }); }
        break;
      }
      case 'toggle-teamplan': {
        const fns = { measurableResult: ObeyaData.updateMeasurableResult, project: ObeyaData.updateProject };
        const fn = fns[target.dataset.type];
        const id = target.dataset.id;
        if (fn) {
          const nu = target.getAttribute('aria-checked') === 'true';
          ObeyaState.mutate((ds) => fn(ds, id, { inTeamPlan: !nu }), nu ? 'uit het teamplan' : 'in het teamplan');
          const knop = root.querySelector('#chip-teamplan');
          if (knop) knop.focus({ preventScroll: true });
        }
        break;
      }
      case 'toggle-note-form': {
        const open = !(ObeyaState.getSelection().context || {}).noteForm;
        ObeyaState.updateSelectionContext({ noteForm: open });
        const veld = document.getElementById(open ? 'f-note-text' : 'toggle-note-form');
        if (veld) veld.focus();
        break;
      }
      case 'chart-status':
        ObeyaState.closeSelection();
        ObeyaState.showOnlyStatus(target.dataset.status, target.dataset.teamplan === '1');
        break;
      case 'install-app':
        ObeyaInstall.installeer();
        break;
      case 'install-menu':
        ObeyaInstall.vanuitMenu();
        break;
      case 'open-sheet': {
        const naam = target.dataset.sheet;
        ObeyaState.openSheet(naam);
        const kop = document.getElementById(naam === 'menu' ? 'menu-sheet-title' : 'filter-sheet-title');
        if (kop) kop.focus({ preventScroll: true });
        break;
      }
      case 'close-sheet':
        sluitBlad();
        break;
      case 'open-search': {
        ObeyaState.setSearchOpen(true);
        const veld = document.getElementById('filter-search');
        if (veld) veld.focus();
        break;
      }
      case 'close-search': {
        ObeyaState.setSearchOpen(false);
        const knop = document.getElementById('search-open-btn');
        if (knop) knop.focus({ preventScroll: true });
        break;
      }
      case 'install-later':
        ObeyaInstall.later();
        break;
      case 'open-vision':
        ObeyaState.select('vision', null, 'view', {});
        { const sluit = root.querySelector('.modal .modal__close'); if (sluit) sluit.focus({ preventScroll: true }); }
        break;
      case 'open-feedback':
        openFeedback();
        break;
      case 'inbox-new':
        ObeyaState.select('inboxNew', null, 'view', { inbox: ObeyaState.getInbox() });
        focusFirstField();
        break;
      case 'inbox-refresh':
        ObeyaState.loadInbox();
        break;
      case 'inbox-triage':
        ObeyaState.select('inboxTriage', Number(target.dataset.issue), 'view', { kind: 'land', item: inboxItem(target.dataset.issue) });
        focusFirstField();
        break;
      case 'inbox-kind':
        ObeyaState.updateSelectionContext({ ...inboxFields(), kind: target.dataset.kind, error: '' });
        break;
      case 'inbox-finish':
        handleInboxFinish(target.dataset.issue);
        break;
      case 'open-print':
        ObeyaState.select('printSheets', null, 'view', {});
        break;
      case 'new-mr-for-project':
        newMeasurableResultForProject(target);
        break;
      case 'new-project':
        ObeyaState.openCanvasNode(target.dataset.canvasOpen);
        ObeyaState.select('project', null, 'new', { objectiveId: target.dataset.objectiveId, measurableResultId: target.dataset.mrId || null });
        break;
      case 'new-action':
        ObeyaState.openCanvasNode(target.dataset.canvasOpen);
        ObeyaState.select('action', null, 'new', { objectiveId: target.dataset.objectiveId, projectId: target.dataset.projectId || null, measurableResultId: target.dataset.mrId || null });
        break;
      // Toevoegen zonder plek: eerst kiezen wat en waaronder.
      case 'new-item':
        ObeyaState.select('newItem', null, 'edit', { kind: 'objective' });
        { const keuze = document.querySelector('input[name="new-kind"]:checked'); if (keuze) keuze.focus(); }
        break;
      case 'edit':
        ObeyaState.select(target.dataset.type, target.dataset.id, 'edit', {});
        break;
      case 'cancel-edit':
        handleCancelEdit(target);
        break;
      case 'duplicate': {
        // Dupliceren (idee 85): de kopie opent meteen om aan te passen.
        let kopie = null;
        ObeyaState.mutate((ds) => { kopie = ObeyaData.duplicateItem(ds, target.dataset.type, target.dataset.id); }, 'dupliceren');
        if (kopie) {
          ObeyaState.select(target.dataset.type, kopie.id, 'edit');
          const veld = document.getElementById(target.dataset.type === 'action' ? 'f-title' : 'f-name');
          if (veld) { veld.focus(); if (veld.select) veld.select(); }
        }
        break;
      }
      case 'save':
        handleSave(target);
        break;
      case 'delete':
        handleDelete(target.dataset.type, target.dataset.id);
        break;
      case 'delete-note':
        if (confirmDialog('Deze notitie verwijderen?')) {
          ObeyaState.mutate((ds) => ObeyaData.deleteNote(ds, target.dataset.id), 'notitie verwijderen');
        }
        break;
      case 'delete-relation': {
        if (!confirmDialog('Deze relatie verwijderen?')) break;
        // De focus gaat naar de volgende rij met een ✕, anders naar "+ Koppelen".
        const rijen = Array.from(root.querySelectorAll('.relations [data-action="delete-relation"]'));
        const volgende = rijen[rijen.indexOf(target) + 1] || rijen[rijen.indexOf(target) - 1];
        const volgendeId = volgende ? volgende.dataset.id : null;
        ObeyaState.mutate((ds) => ObeyaData.deleteRelation(ds, target.dataset.id), 'relatie verwijderen');
        const doel = (volgendeId && root.querySelector(`.relations [data-action="delete-relation"][data-id="${CSS.escape(volgendeId)}"]`))
          || root.querySelector('.relations [data-action="toggle-link-form"]');
        if (doel) doel.focus();
        meldKoppeling('Koppeling verwijderd.');
        break;
      }
      case 'toggle-link-form': {
        const open = !(ObeyaState.getSelection().context || {}).linking;
        ObeyaState.updateSelectionContext({ linking: open });
        const veld = open ? root.querySelector('.relations .relation-form__filter') : root.querySelector('.relations [data-action="toggle-link-form"]');
        if (veld) veld.focus();
        break;
      }
      case 'edit-note':
        ObeyaState.startEditNote(target.dataset.id);
        break;
      case 'cancel-note-edit':
        ObeyaState.stopEditNote();
        break;
      case 'import':
        if (!ObeyaState.boardSettingsAccess().may) break;
        document.getElementById('import-file').click();
        break;
      case 'git-edit-address': {
        ObeyaState.updateSelectionContext({ editAddress: true });
        const veld = document.getElementById('f-git-owner');
        if (veld) veld.focus();
        break;
      }
      case 'copy-team-link':
      case 'copy-invite-mail': {
        const veld = document.getElementById(action === 'copy-team-link' ? 'f-team-link' : 'f-invite-mail');
        if (!veld) break;
        // Zichtbaar op de knop, en voor een schermlezer in de statusregel;
        // na drie seconden staat de knop er weer gewoon.
        const klaar = () => {
          const label = target.dataset.label || target.textContent;
          target.dataset.label = label;
          target.textContent = 'Gekopieerd';
          const status = document.getElementById('invite-copy-status');
          if (status) status.textContent = action === 'copy-team-link' ? 'De link is gekopieerd.' : 'De tekst van de e-mail is gekopieerd.';
          clearTimeout(target._terug);
          target._terug = setTimeout(() => { target.textContent = label; if (status) status.textContent = ''; }, 3000);
        };
        const alsTekst = () => {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(veld.value).then(klaar, () => { veld.select(); });
          else veld.select();
        };
        // De e-mail gaat ook opgemaakt mee (logo bovenaan, klikbare links):
        // Outlook en Gmail plakken die versie, een programma zonder opmaak de
        // platte tekst. Lukt dat niet, dan alleen de tekst.
        const opgemaakt = action === 'copy-invite-mail' && document.getElementById('invite-mail-html');
        if (opgemaakt && navigator.clipboard && navigator.clipboard.write && typeof ClipboardItem === 'function') {
          const item = new ClipboardItem({
            'text/plain': new Blob([veld.value], { type: 'text/plain' }),
            'text/html': new Blob([opgemaakt.innerHTML], { type: 'text/html' }),
          });
          navigator.clipboard.write([item]).then(klaar, alsTekst);
        } else alsTekst();
        break;
      }
      case 'recheck-access':
        ObeyaState.refreshConfirmTeam();
        break;
      case 'recheck-team-access':
        ObeyaState.loadTeamAccess();
        break;
      case 'load-github-teams':
        ObeyaState.loadGithubTeams();
        break;
      case 'export':
        // Van het oefenbord een eigen bestandsnaam, zodat niemand het later
        // voor het eigen bord aanziet (review data-guardian).
        ObeyaData.downloadDataset(ObeyaState.getDataset(), ObeyaOefenbord.actief ? `oefenbord-export-${new Date().toISOString().slice(0, 10)}.json` : undefined);
        break;
      case 'reset-data':
        if (!ObeyaState.boardSettingsAccess().may) break;
        ObeyaState.resetToExampleData(() =>
          confirmDialog('Dit vervangt de huidige data door de voorbeelddata uit data/obeya.json. Exporteer eerst als je wijzigingen wilt bewaren. Doorgaan?')
        );
        break;
      case 'undo':
        ObeyaState.undo();
        break;
      case 'hard-reset':
        if (confirmDialog('Alle lokaal in deze browser bewaarde Obeya-data wissen en opnieuw beginnen met de voorbeelddata? Dit kan niet ongedaan worden gemaakt.')) {
          ObeyaState.clearStoredData();
          window.location.reload();
        }
        break;
      case 'manage-owners':
        openSettings('owners');
        break;
      case 'manage-status-labels':
        openSettings('statusLabels');
        break;
      case 'git-configure':
        openSettings('team');
        break;
      case 'toggle-token-visibility': {
        // Even kunnen zien wat je geplakt hebt; puur in de DOM, want een
        // hertekening zou de knop toch weer op verborgen zetten.
        const veld = document.getElementById('f-git-token');
        if (!veld) break;
        const zichtbaar = veld.type === 'text';
        veld.type = zichtbaar ? 'password' : 'text';
        target.textContent = zichtbaar ? 'Tonen' : 'Verbergen';
        break;
      }
      case 'git-test':
        ObeyaState.testGitConnection();
        break;
      case 'git-replace-with-team':
        if (confirmDialog('Alles in deze browser vervangen door de laatste versie van het team?\n\nWijzigingen die je nog niet hebt gedeeld, gaan verloren. Ongedaan maken kan zolang je de pagina niet herlaadt; exporteer eerst als je ze wilt bewaren.')) {
          ObeyaState.replaceWithTeamVersion().then((res) => {
            if (!res.ok) alert('Overnemen mislukt: ' + H.gitErrorMessage(res.error, res.detail));
          });
        }
        break;
      case 'git-disconnect':
        if (confirmDialog('Verbinding met GitHub verwijderen? Het token wordt uit deze browser gewist.')) {
          ObeyaState.clearGitConfig();
        }
        break;
      case 'git-pull':
        handleGitPull();
        break;
      case 'git-push':
        handleGitPush();
        break;
      case 'set-canvas-lens':
        ObeyaState.setCanvasLens(target.dataset.lens);
        break;
      case 'canvas-focus':
        ObeyaState.toggleCanvasFocus(target.dataset.id);
        break;
      case 'canvas-open': {
        const id = target.dataset.id;
        ObeyaState.toggleCanvasOpen(id);
        if (ObeyaState.getCanvasState().opened.includes(id)) showOpenedChildren(id);
        break;
      }
      case 'canvas-open-all': {
        const mode = target.dataset.mode;
        ObeyaState.setCanvasOpen(mode === 'none' ? [] : ObeyaCanvas.openableIds(ObeyaState.getDataset(), ObeyaState.getFilters(), mode === 'themes'));
        break;
      }
      case 'set-chain-layout':
        ObeyaState.setChainLayout(target.dataset.layout);
        break;
      case 'set-canvas-detail':
        ObeyaState.setCanvasDetail(target.dataset.detail);
        break;
      case 'canvas-expand':
        ObeyaState.toggleCanvasExpand(target.dataset.id);
        break;
      case 'canvas-fold':
        ObeyaState.toggleCanvasFold(target.dataset.id);
        break;
      case 'canvas-fold-all':
        ObeyaState.setCanvasFoldAll(target.dataset.mode === 'fold');
        break;
      case 'canvas-clear-focus':
        ObeyaState.toggleCanvasFocus(null);
        break;
      case 'canvas-zoom-in':
        ObeyaState.zoomIntoObjective(target.dataset.id);
        break;
      case 'canvas-zoom': {
        const z = ObeyaState.getCanvasState().zoom;
        if (target.dataset.zoom === 'in' || target.dataset.zoom === 'out') {
          // Rond het midden van het venster, net als het wiel rond de muis.
          const res = ObeyaCanvas.zoomAt(root, z + (target.dataset.zoom === 'in' ? 0.1 : -0.1));
          if (res) ObeyaState.rememberCanvasZoom(res.zoom, res.layoutWidth);
          ObeyaCanvas.drawConnections(root);
        } else ObeyaState.setCanvasZoom(ObeyaCanvas.fitZoom(root, { presentation: ObeyaState.isPresentationMode() }));
        break;
      }
      case 'toggle-presentation':
        ObeyaState.togglePresentationMode();
        // Op het canvas meteen passend maken voor het scherm waar het nu op
        // staat: groter in de kamermodus, terug naar normaal erbuiten.
        if (ObeyaState.getView() === 'canvas') {
          ObeyaState.setCanvasZoom(ObeyaState.isPresentationMode() ? ObeyaCanvas.fitZoom(root, { presentation: true }) : 1);
        }
        break;
      case 'set-zoom':
        ObeyaState.setZoomLevel(target.dataset.zoom);
        break;
      case 'set-matrix-mode':
        ObeyaState.setMatrixMode(target.dataset.matrixMode);
        break;
      case 'filter-theme-pair': {
        const ids = [target.dataset.themeA, target.dataset.themeB].filter(Boolean);
        ObeyaState.isolateThemes(ids);
        ObeyaState.setView('list');
        break;
      }
      case 'filter-owner-theme':
        ObeyaState.isolateThemes([target.dataset.themeId]);
        ObeyaState.setOwnerFilter(target.dataset.owner);
        ObeyaState.setView('list');
        break;
      case 'toggle-flag':
        ObeyaState.mutate((ds) => ObeyaData.toggleFlag(ds, target.dataset.id));
        break;
      // Wijzigingen bevestigen of afwijzen (stap 3 van het wijzigingslog).
      case 'confirm-change': {
        if (target.getAttribute('aria-disabled') === 'true') break;
        const res = ObeyaState.confirmChange(target.dataset.changeId);
        if (!res.ok) { alert(REVIEW_FOUT[res.error] || 'Bevestigen lukte niet.'); break; }
        focusAfterReview();
        break;
      }
      case 'toggle-history': {
        const sel = ObeyaState.getSelection();
        const open = !(sel && sel.context && sel.context.history);
        ObeyaState.updateSelectionContext({ history: open });
        // Open: naar de kop van de geschiedenis onderaan. Dicht: terug naar ⋯,
        // waar je hem opende.
        const doel = open ? document.getElementById('history-kop') : document.querySelector('#more-menu summary');
        if (doel) { doel.focus({ preventScroll: true }); doel.scrollIntoView({ block: open ? 'start' : 'nearest', behavior: 'smooth' }); }
        break;
      }
      // De planning: inzoomen op één doel, of (zonder id) weer alle doelen.
      case 'planning-focus':
        ObeyaState.setPlanningObjective(target.dataset.id);
        { const terug = root.querySelector(target.dataset.id ? '.gantt-focus .filter-active__remove' : '[data-action="set-timeline-mode"][data-mode="planning"]'); if (terug) terug.focus({ preventScroll: true }); }
        break;
      case 'set-timeline-mode':
        ObeyaState.setTimelineMode(target.dataset.mode);
        { const knop = root.querySelector(`[data-action="set-timeline-mode"][data-mode="${target.dataset.mode}"]`); if (knop) knop.focus(); }
        break;
      case 'toggle-teamplan-attention':
        // De knop heeft een vast id: na opnieuw tekenen staat de focus er weer op.
        ObeyaState.setTeamPlanAttentionOpen(!ObeyaState.isTeamPlanAttentionOpen());
        break;
      case 'finish-meeting': {
        const open = ObeyaHistory.pending(ObeyaState.getDataset().changeLog).length;
        if (open && !confirmDialog(`Er ${open === 1 ? 'staat nog 1 wijziging' : `staan nog ${open} wijzigingen`} te bevestigen. Toch afronden?`)) break;
        ObeyaState.finishMeeting();
        { const knop = root.querySelector('[data-action="finish-meeting"]'); if (knop) knop.focus(); }
        break;
      }
      case 'revert-change':
      case 'keep-change': {
        if (target.getAttribute('aria-disabled') === 'true') break;
        const id = target.dataset.changeId;
        const res = action === 'revert-change' ? ObeyaState.revertChange(id) : ObeyaState.keepRejectedChange(id);
        if (!res.ok && res.error !== 'changed-since') { alert(REVIEW_FOUT[res.error] || 'Dat lukte niet.'); break; }
        // Lukte terugdraaien niet, dan staat de uitleg bij de regel; anders door.
        if (!res.ok) { const k = root.querySelector(`[data-action="keep-change"][data-change-id="${id}"]`); if (k) k.focus(); break; }
        focusAfterReview();
        break;
      }
      case 'start-reject': {
        if (target.getAttribute('aria-disabled') === 'true') break;
        const id = target.dataset.changeId || null;
        const vorige = ObeyaState.getRejectingChange();
        ObeyaState.setRejectingChange(id);
        if (id) { const veld = document.getElementById('f-reject-reason'); if (veld) veld.focus(); }
        else { const knop = root.querySelector(`[data-action="start-reject"][data-change-id="${vorige}"]`); if (knop) knop.focus(); }
        break;
      }
      // Een signaal bij het formuleren wegklikken: stil zolang het formulier open is.
      case 'dismiss-signal': {
        const plek = document.getElementById(`${target.dataset.for}-signal`);
        if (plek) { plek.dataset.dismissed = '1'; plek.dataset.shown = ''; plek.innerHTML = ''; }
        const veld = document.getElementById(target.dataset.for);
        if (veld) veld.focus();
        break;
      }
      case 'toggle-chip': {
        if (openChipName() === target.dataset.chip) { closeChip(); break; }
        ObeyaState.updateSelectionContext({ chip: target.dataset.chip });
        const veld = root.querySelector(`#chip-panel-${target.dataset.chip} select, #chip-panel-${target.dataset.chip} input`);
        if (veld) veld.focus();
        break;
      }
      // Een eigenaar bewerken (naam, rollen, GitHub-login): open of dicht onder zijn regel.
      case 'edit-person': {
        const naam = target.dataset.owner;
        const open = (ObeyaState.getSelection().context || {}).person === naam;
        ObeyaState.updateSelectionContext({ person: open ? null : naam });
        if (open) focusPersonButton(naam);
        else { const veld = document.getElementById('f-person-name'); if (veld) veld.focus(); }
        break;
      }
      case 'rename-role': {
        const rol = ObeyaData.getRoles(ObeyaState.getDataset()).find((r) => r.id === target.dataset.role);
        if (!rol) break;
        const naam = window.prompt(`Nieuwe naam voor de rol "${rol.name}":`, rol.name);
        if (naam === null) break;
        let ok = null;
        ObeyaState.mutate((ds) => { ok = ObeyaData.updateRole(ds, rol.id, { name: naam }); }, 'rol hernoemd');
        if (!ok) alert('Geef een naam die nog niet als rol bestaat.');
        break;
      }
      case 'remove-role': {
        const ds0 = ObeyaState.getDataset();
        const rol = ObeyaData.getRoles(ds0).find((r) => r.id === target.dataset.role);
        if (!rol) break;
        const mensen = ObeyaData.getOwnerOptions(ds0).filter((o) => ObeyaData.getPerson(ds0, o).roles.includes(rol.id));
        const vraag = mensen.length
          ? `De rol "${rol.name}" verwijderen? ${mensen.join(', ')} ${mensen.length === 1 ? 'heeft' : 'hebben'} deze rol en ${mensen.length === 1 ? 'raakt hem' : 'raken hem'} kwijt.`
          : `De rol "${rol.name}" verwijderen?`;
        if (!confirmDialog(vraag)) break;
        ObeyaState.mutate((ds) => ObeyaData.removeRole(ds, rol.id), 'rol verwijderd');
        break;
      }
      case 'rename-role-group': {
        const groep = ObeyaData.getRoleGroups(ObeyaState.getDataset()).find((g) => g.id === target.dataset.group);
        if (!groep) break;
        const naam = window.prompt(`Nieuwe naam voor de groep "${groep.name}":`, groep.name);
        if (naam === null) break;
        let ok = null;
        ObeyaState.mutate((ds) => { ok = ObeyaData.updateRoleGroup(ds, groep.id, { name: naam }); }, 'groep hernoemd');
        if (!ok) alert('Geef een naam die nog niet als groep bestaat.');
        break;
      }
      case 'remove-role-group': {
        const groep = ObeyaData.getRoleGroups(ObeyaState.getDataset()).find((g) => g.id === target.dataset.group);
        if (!groep) break;
        if (!confirmDialog(`De groep "${groep.name}" verwijderen? De rollen zelf en wie al betrokken is, blijven staan.`)) break;
        ObeyaState.mutate((ds) => ObeyaData.removeRoleGroup(ds, groep.id), 'groep verwijderd');
        break;
      }
      case 'remove-owner': {
        const name = target.dataset.owner;
        if (!confirmDialog(H.removeOwnerWarning(ObeyaState.getDataset(), name))) break;
        ObeyaState.mutate((ds) => ObeyaData.removeOwner(ds, name, { clearFromItems: true }));
        break;
      }
      default:
        break;
    }
  });

  // Keyboard support: theme columns, board/list/matrix rows and item-list
  // rows are focusable (tabindex="0", role="button") but are not native
  // buttons, so Enter/Space need to trigger the same click behaviour.
  // Attached to document (not root) so Escape still works even if focus
  // ends up outside #app, e.g. on <body> right after a re-render.
  document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd+Z draait de laatste wijziging terug — behalve in een tekstveld,
    // waar de browser zijn eigen ongedaan-maken heeft en die voorgaat.
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (ObeyaState.canUndo()) {
        e.preventDefault();
        ObeyaState.undo();
      }
      return;
    }
    // De onderdelen van Instellingen: pijltjes omhoog/omlaag, Home en End.
    if (e.target.matches && e.target.matches('.settings__tab') && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      const tabs = Array.from(root.querySelectorAll('.settings__tab'));
      const i = tabs.indexOf(e.target);
      const j = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + tabs.length) % tabs.length;
      e.preventDefault();
      openSettings(tabs[j].dataset.section);
      return;
    }
    // In een open blad van de telefoon of een open venster blijft Tab binnen
    // het blad of venster (review ux-designer bij idee 106).
    if (e.key === 'Tab') {
      const vensters = root.querySelectorAll('[role="dialog"][aria-modal="true"]');
      const bak = ObeyaState.getOpenSheet()
        ? root.querySelector(ObeyaState.getOpenSheet() === 'menu' ? '#menu-sheet' : '#filter-sheet')
        : vensters[vensters.length - 1];
      if (bak) houdTabBinnen(e, bak);
    }
    if (e.key === 'Escape') {
      // Het menu ⋯ in het detailscherm sluit eerst, met de focus op ⋯.
      // Zo ook het menu + van een sectie op de telefoon.
      const plusMenu = root.querySelector('.section-add[open]');
      if (plusMenu) { plusMenu.open = false; plusMenu.querySelector('summary').focus(); return; }
      const meerMenu = root.querySelector('#more-menu[open]');
      if (meerMenu) { meerMenu.open = false; meerMenu.querySelector('summary').focus(); return; }
      // Een open filtermenu sluit eerst, met de focus op zijn knop.
      const menuOpen = ObeyaState.getOpenFilterMenu();
      if (menuOpen) {
        ObeyaState.closeFilterMenu();
        const knop = root.querySelector(`#fm-btn-${menuOpen}`);
        if (knop) knop.focus({ preventScroll: true });
        return;
      }
      // Daarna een blad van de telefoon (menu of filters), met de focus op zijn knop.
      if (sluitBlad()) return;
      // Het statuspaneel van het team sluit eerst, met de focus op de chip.
      const paneel = document.querySelector('.team-status__menu[open]');
      if (paneel) { paneel.open = false; paneel.querySelector('summary').focus(); return; }
      // De legenda van de rustige status, als de focus erin staat.
      const legenda = e.target.closest && e.target.closest('.status-legend[open]');
      if (legenda && !ObeyaState.isPresentationMode()) { legenda.open = false; legenda.querySelector('summary').focus(); return; }
      // Een open paneel onder een knop in de kopregel sluit eerst, en het veld
      // voor de reden van afwijzen ook.
      if (closeChip()) return;
      // Het notitieformulier sluit eerst, met de focus op "+ Notitie".
      const selN = ObeyaState.getSelection();
      if (selN && selN.context && selN.context.noteForm) {
        ObeyaState.updateSelectionContext({ noteForm: false });
        const knop = document.getElementById('toggle-note-form');
        if (knop) knop.focus();
        return;
      }
      // Het koppelformulier sluit eerst, met de focus op "+ Koppelen".
      const sel = ObeyaState.getSelection();
      if (sel && sel.context && sel.context.linking) {
        ObeyaState.updateSelectionContext({ linking: false });
        const knop = root.querySelector('.relations [data-action="toggle-link-form"]');
        if (knop) knop.focus();
        return;
      }
      const afwijzen = ObeyaState.getRejectingChange();
      if (afwijzen) {
        ObeyaState.setRejectingChange(null);
        const knop = root.querySelector(`[data-action="start-reject"][data-change-id="${afwijzen}"]`);
        if (knop) knop.focus();
        return;
      }
      if (ObeyaState.getSelection()) { closeModal(); return; }
      if (ObeyaState.getView() === 'canvas' && ObeyaState.getCanvasState().focusId) { ObeyaState.toggleCanvasFocus(null); return; }
      if (ObeyaState.getView() === 'canvas' && ObeyaState.getCanvasState().selecting) { ObeyaState.toggleCanvasSelecting(); const knop = root.querySelector('.canvas-controls [data-action="canvas-select-mode"]'); if (knop) knop.focus(); return; }
      if (ObeyaState.isPresentationMode()) { ObeyaState.togglePresentationMode(); return; }
      if (ObeyaState.getView() === 'help') { closeHelp(); return; }
      return;
    }
    // Op het Bord: Alt+pijltjes verschuiven een doel of een thema.
    if (e.altKey && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && ObeyaState.getView() === 'board' && !ObeyaState.getSelection()) {
      if (ObeyaWall.boardKeyMove(document.activeElement, e.key, wallApi)) e.preventDefault();
      return;
    }
    // Op de muur: Alt+↑ / Alt+↓ verschuift het briefje met de focus.
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && ObeyaState.getView() === 'canvas' && !ObeyaState.getSelection()) {
      if (ObeyaWall.keyMove(document.activeElement, e.key === 'ArrowUp' ? -1 : 1, wallApi)) e.preventDefault();
      return;
    }
    // Op het canvas: 1, 2 en 3 wisselen van lens, ook in de kamermodus.
    if (['1', '2', '3'].includes(e.key) && ObeyaState.getView() === 'canvas' && !ObeyaState.getSelection()
      && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) && !e.metaKey && !e.ctrlKey && !e.altKey) {
      ObeyaState.setCanvasLens({ 1: 'strategic', 2: 'operational', 3: 'chain' }[e.key]);
      return;
    }
    if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-review-field]')) {
      commitReviewField(e.target);
      return;
    }
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(e.target.tagName)) return;
    const target = e.target.closest('[role="button"]');
    if (!target) return;
    e.preventDefault();
    target.click();
  });

  // Wat binnen een venster of blad met Tab bereikbaar is. Van een groep
  // keuzerondjes telt alleen het gekozen rondje (of het eerste als er geen
  // gekozen is), net als in de browser zelf.
  function tabStops(bak) {
    const rondjes = Array.from(bak.querySelectorAll('input[type="radio"]'));
    return Array.from(bak.querySelectorAll('button, input, select, textarea, a[href], summary, [tabindex]'))
      .filter((el) => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length)
      .filter((el) => {
        if (el.type !== 'radio' || !el.name) return true;
        const groep = rondjes.filter((r) => r.name === el.name);
        return el === (groep.find((r) => r.checked) || groep[0]);
      });
  }

  function houdTabBinnen(e, bak) {
    // Loopt de rondleiding, dan hoort het paneel erbij: na het laatste in het
    // venster komt het paneel, en na het paneel weer het venster.
    const tour = document.getElementById('rondleiding');
    const eigen = tabStops(bak);
    const extra = tour ? tabStops(tour) : [];
    const items = eigen.concat(extra);
    if (!items.length) return;
    const eerste = items[0];
    const laatste = items[items.length - 1];
    const nu = document.activeElement;
    // Een rondje in een groep telt als het rondje dat met Tab bereikbaar is.
    const plek = nu && nu.type === 'radio' && nu.name ? items.find((el) => el.type === 'radio' && el.name === nu.name) : nu;
    if (!bak.contains(nu) && !(tour && tour.contains(nu))) { e.preventDefault(); (e.shiftKey ? laatste : eerste).focus(); }
    else if (extra.length && eigen.length && !e.shiftKey && plek === eigen[eigen.length - 1]) { e.preventDefault(); extra[0].focus(); }
    else if (extra.length && eigen.length && e.shiftKey && plek === extra[0]) { e.preventDefault(); eigen[eigen.length - 1].focus(); }
    else if (e.shiftKey && plek === eerste) { e.preventDefault(); laatste.focus(); }
    else if (!e.shiftKey && plek === laatste) { e.preventDefault(); eerste.focus(); }
  }

  // Kleuren (idee 106): het vlakje en het tekstveld van de eigen kleur passen
  // de kleur meteen toe, zonder het venster opnieuw op te bouwen, zodat de
  // kleurkiezer van de browser open kan blijven terwijl je schuift.
  // Alleen als de tekst verandert, zodat een schermlezer bij het schuiven niet
  // steeds dezelfde zin voorleest.
  function zeg(regel, tekst) {
    if (regel && regel.textContent !== tekst) regel.textContent = tekst;
  }

  // Een kleurkeuze verandert het hele scherm; de meldingsregel van het venster
  // zegt wat er nu geldt, zodat ook wie een schermlezer gebruikt het merkt.
  function kleurMelding(k) {
    const naam = k.palet === 'eigen' ? 'Eigen kleur' : ObeyaKleuren.PALETTEN[k.palet].naam;
    const stand = k.modus === 'systeem' ? `zoals je systeem, nu ${k.donker ? 'donker' : 'licht'}` : (k.donker ? 'donker' : 'licht');
    return `${naam}, ${stand}.`;
  }

  function kleurGekozen(k) {
    render();
    const noticeEl = root.querySelector('.settings__notice');
    if (noticeEl) noticeEl.textContent = kleurMelding(k);
  }

  // Zet het systeem om terwijl de app openstaat (js/kleurenschema.js), dan
  // klopt de hint in Instellingen → Kleuren niet meer: opnieuw opbouwen en melden.
  document.addEventListener('obeya-kleuren-systeem', () => {
    const sel = ObeyaState.getSelection();
    if (sel && sel.type === 'settings' && sel.context && sel.context.section === 'colors') kleurGekozen(ObeyaKleurenschema.huidig());
  });

  function eigenKleur(veld, definitief) {
    const tekst = document.getElementById('f-kleur-code');
    const kiezer = document.getElementById('f-kleur-kiezer');
    const staat = document.getElementById('kleur-eigen-staat');
    const hex = ObeyaKleuren.normaal(veld.value);
    if (!hex) {
      if (definitief && tekst) {
        tekst.setAttribute('aria-invalid', 'true');
        zeg(staat, 'Dit is geen kleurcode. Gebruik de vorm #2f6f73.');
      }
      return;
    }
    const k = ObeyaKleurenschema.bewaar({ palet: 'eigen', eigen: hex });
    if (tekst) { tekst.removeAttribute('aria-invalid'); if (veld !== tekst) tekst.value = hex; }
    if (kiezer && veld !== kiezer) kiezer.value = hex;
    zeg(staat, ObeyaKleuren.uitleg(k));
    const staal = document.querySelector('label[for="f-kleur-eigen"] .kleur-optie__staal');
    if (staal) {
      staal.style.setProperty('--staal-top', k.kleuren.topbar);
      staal.style.setProperty('--staal-brand', k.kleuren.brand);
      staal.style.setProperty('--staal-sel', k.kleuren.selectie);
    }
  }

  root.addEventListener('change', (e) => {
    if (e.target.id === 'f-convert-target') { bestemmingGekozen(e.target); return; }
    if (e.target.matches('[data-kleur-palet]')) { kleurGekozen(ObeyaKleurenschema.bewaar({ palet: e.target.value })); return; }
    if (e.target.matches('[data-kleur-modus]')) { kleurGekozen(ObeyaKleurenschema.bewaar({ modus: e.target.value })); return; }
    if (e.target.matches('[data-kleur-eigen]')) { eigenKleur(e.target, true); return; }
    if (e.target.name === 'feedback-kind' || e.target.id === 'f-feedback-itemname') {
      const sel = ObeyaState.getSelection();
      if (sel && sel.type === 'feedback') {
        if (e.target.name === 'feedback-kind') sel.context.soort = e.target.value;
        else ObeyaState.updateSelectionContext({ withItemName: e.target.checked });
      }
      return;
    }
    if (e.target.matches('[data-canvas-group]')) {
      ObeyaState.setCanvasGroupBy(e.target.value);
      return;
    }
    if (e.target.matches('[data-show-all-changes]')) {
      const waar = e.target.dataset.showAllChanges;
      ObeyaState.setShowAllChanges(e.target.checked);
      const vinkje = root.querySelector(`[data-show-all-changes="${waar}"]`);
      if (vinkje) vinkje.focus();
      return;
    }
    if (e.target.matches('input[name="new-kind"]')) {
      ObeyaState.updateSelectionContext({ kind: e.target.value });
      const keuze = document.querySelector(`input[name="new-kind"][value="${e.target.value}"]`);
      if (keuze) keuze.focus();
      return;
    }
    if (e.target.matches('[data-me-pick]')) {
      ObeyaState.setMe(e.target.value || null);
      const veld = document.getElementById('f-me');
      if (veld) veld.focus();
      return;
    }
    if (e.target.matches('[data-canvas-select]')) {
      ObeyaState.toggleCanvasSelected(e.target.dataset.canvasSelect, e.target.checked);
      return;
    }
    if (e.target.matches('[data-bulk]')) {
      // Met de pijltjes door een dichte keuzelijst lopen geeft in sommige
      // browsers bij elke stap een change: dan pas bij Enter of bij verlaten.
      if (bulkPijltjes) return;
      applyBulkSelect(e.target);
      return;
    }
    if (e.target.matches('[data-group-role]')) {
      const id = e.target.dataset.groupRole;
      const rolId = e.target.value;
      const roleIds = Array.from(root.querySelectorAll(`[data-group-role="${CSS.escape(id)}"]:checked`), (i) => i.value);
      ObeyaState.mutate((ds) => ObeyaData.updateRoleGroup(ds, id, { roleIds }), 'rollen van een groep aangepast');
      const vinkje = root.querySelector(`[data-group-role="${CSS.escape(id)}"][value="${CSS.escape(rolId)}"]`);
      if (vinkje) vinkje.focus();
      return;
    }
    // Het GitHub-team van het bord: kiezen slaat meteen op. Weghalen maakt
    // bevestigen minder streng (dan gelden de vinkjes), dus eerst een vraag
    // (review data-guardian).
    if (e.target.matches('[data-github-team-pick]')) {
      const slug = e.target.value;
      const was = ObeyaData.getGithubTeam(ObeyaState.getDataset());
      if (!slug && was && !confirmDialog(`Het GitHub-team "${was}" weghalen bij dit bord?\n\nDan bepalen de vinkjes "mag bevestigen" bij de rollen weer wie mag bevestigen. Dat is een afspraak in de app, geen controle door GitHub. Ongedaan maken kan.`)) {
        render();
        return;
      }
      ObeyaState.setGithubTeam(slug);
      const keuze = root.querySelector('#f-github-team');
      if (keuze) keuze.focus();
      return;
    }
    if (e.target.matches('[data-role-confirm]')) {
      const id = e.target.dataset.roleConfirm;
      const aan = e.target.checked;
      ObeyaState.mutate((ds) => ObeyaData.updateRole(ds, id, { canConfirm: aan }), aan ? 'rol mag bevestigen' : 'rol mag niet meer bevestigen');
      const vinkje = root.querySelector(`[data-role-confirm="${id}"]`);
      if (vinkje) vinkje.focus();
      return;
    }
    // Een resultaat van een ander doel: kiezen is toevoegen.
    if (e.target.matches('[data-mr-elsewhere-pick]')) {
      addElsewhere();
      return;
    }
    // Een andere soort: andere plekken om onder te hangen.
    if (e.target.matches('[data-inbox-type]')) {
      ObeyaState.updateSelectionContext({ ...inboxFields(), parentId: '' });
      return;
    }
    // Tekstvelden in de ronde slaan niet op bij "change": dan bouwt het
    // scherm opnieuw op tijdens het wegklikken en gaat de klik op "Volgende"
    // verloren. Ze worden weggeschreven bij elke stap, bij sluiten en hier,
    // vóórdat een keuzelijst het scherm opnieuw opbouwt.
    if (e.target.matches('[data-review-field], #rv-note')) return;
    if (e.target.id === 'rv-note-author') { H.setLastAuthor(e.target.value); return; }
    if (e.target.id === 'f-auto-pull') { ObeyaState.setAutoPull(e.target.checked); return; }
    if (e.target.id === 'f-auto-share') { ObeyaState.setAutoShare(e.target.checked); return; }
    // (Ook als het scherm daarbij opnieuw wordt opgebouwd, houdt e.target
    // zijn gekozen waarde en data-attributen.)
    // Streefkwartaal in het detailscherm: "2026-3" = 2026 Q3, "2026-" = heel jaar.
    if (e.target.matches('[data-quick-period]')) {
      const { type, id } = e.target.dataset;
      const [jaar, kwartaal] = e.target.value.split('-');
      const fn = QUICK_UPDATE[type];
      const velden = { periodYear: jaar ? Number(jaar) : null, periodQuarter: kwartaal ? Number(kwartaal) : null };
      const uitstel = uitstelVraag(type, id, velden);
      // Geannuleerd: de keuzelijst terug naar wat er stond.
      if (!uitstel) { render(); return; }
      if (fn) ObeyaState.mutate((ds) => { fn(ds, id, velden); uitstelNotitie(ds, id, uitstel); }, uitstel.naar ? 'streefkwartaal verschoven' : 'streefkwartaal aangepast');
      return;
    }
    // Beginkwartaal in het detailscherm (idee 130): "2026-Q1", of leeg.
    if (e.target.matches('[data-quick-start]')) {
      const { type, id } = e.target.dataset;
      const fn = QUICK_UPDATE[type];
      if (fn) ObeyaState.mutate((ds) => fn(ds, id, { startPeriod: e.target.value || null }), 'beginkwartaal aangepast');
      return;
    }
    if (e.target.matches('[data-quick-status], [data-quick-owner]')) flushReviewFields();
    if (e.target.matches('[data-quick-status]')) {
      const { type, id } = e.target.dataset;
      const fns = {
        measurableResult: ObeyaData.updateMeasurableResult,
        project: ObeyaData.updateProject,
        action: ObeyaData.updateAction,
      };
      const fn = fns[type];
      // Gekozen in het paneel onder de knop: paneel dicht, focus terug op de knop.
      if (e.target.id === 'chip-status-select') {
        if (fn) ObeyaState.mutate((ds) => fn(ds, id, { status: e.target.value }), 'status aangepast');
        closeChip();
        return;
      }
      if (fn) ObeyaState.mutate((ds) => fn(ds, id, { status: e.target.value }));
      return;
    }
    // Betrokkenen via de knop in de kopregel (idee 74): elk vinkje slaat meteen op.
    if (e.target.matches('[data-quick-involved-panel] [data-involved]')) {
      const paneel = e.target.closest('[data-quick-involved-panel]');
      const { type, id } = paneel.dataset;
      const naam = e.target.value;
      const involved = Array.from(paneel.querySelectorAll('[data-involved]:checked')).map((i) => i.value);
      const fn = QUICK_UPDATE[type];
      if (fn) ObeyaState.mutate((ds) => fn(ds, id, { involved }), 'betrokkenen aangepast');
      const vinkje = Array.from(root.querySelectorAll('[data-quick-involved-panel] [data-involved]')).find((i) => i.value === naam);
      if (vinkje) vinkje.focus();
      return;
    }
    if (e.target.matches('[data-quick-owner]')) {
      const { type, id } = e.target.dataset;
      // Gekozen in het paneel onder de knop: paneel dicht, focus terug op de knop.
      if (e.target.id === 'chip-owner-select') {
        const fn = QUICK_UPDATE[type];
        if (fn) ObeyaState.mutate((ds) => fn(ds, id, { owner: e.target.value.trim() }), 'eigenaar aangepast');
        closeChip();
        return;
      }
      const fns = {
        objective: ObeyaData.updateObjective,
        measurableResult: ObeyaData.updateMeasurableResult,
        project: ObeyaData.updateProject,
        action: ObeyaData.updateAction,
      };
      const fn = fns[type];
      if (fn) ObeyaState.mutate((ds) => fn(ds, id, { owner: e.target.value.trim() }));
      return;
    }
    if (e.target.name === 'filter-theme') { ObeyaState.toggleThemeFilter(e.target.value); return; }
    if (e.target.name === 'filter-status') { ObeyaState.toggleStatusFilter(e.target.value); return; }
    if (e.target.name === 'filter-person') { ObeyaState.togglePersonFilter(e.target.value); return; }
    if (e.target.name === 'filter-people-scope') { ObeyaState.setPeopleScope(e.target.value); return; }
    // Eigen afbeelding kiezen zonder dat er al een is: eerst een bestand.
    if (e.target.name === 'favicon' && e.target.value === 'custom'
      && !val('f-favicon-data') && ObeyaData.getFavicon(ObeyaState.getDataset()).kind !== 'custom') {
      document.getElementById('f-favicon-file').click();
      return;
    }
    if (e.target.id === 'f-favicon-file') {
      readFaviconFile(e.target.files && e.target.files[0]);
      e.target.value = '';
      return;
    }
    if (e.target.name === 'print-sheet') {
      syncPrintThemeChoice();
      return;
    }
    // Een eigen kleur kiezen betekent ook: de eigen kleur gebruiken.
    if (e.target.id === 'f-theme-color-custom') {
      const radio = root.querySelector('.modal input[name="theme-color"][value="custom"]');
      if (radio) radio.checked = true;
      return;
    }
    if (e.target.name === 'filter-principle') {
      ObeyaState.setPrincipleFilter(e.target.value);
      return;
    }
    if (e.target.name === 'filter-year') {
      ObeyaState.setYearFilter(e.target.value);
      return;
    }
    if (e.target.name === 'filter-quarter') {
      ObeyaState.setQuarterFilter(e.target.value);
      return;
    }
    if (e.target.id === 'filter-teamplan') {
      ObeyaState.setTeamPlanOnly(e.target.checked);
      return;
    }
    if (e.target.id === 'import-file' && e.target.files && e.target.files[0]) {
      if (!ObeyaState.boardSettingsAccess().may) { e.target.value = ''; return; }
      handleImportFile(e.target.files[0]);
      e.target.value = '';
    }
  });

  // The board (theme columns) scrolls horizontally. A normal vertical mouse
  // wheel should keep scrolling the *page* as usual — trackpad users get
  // horizontal scroll natively from a two-finger swipe, and a mouse user
  // can drag the always-visible scrollbar added in css/styles.css. (An
  // earlier version of this hijacked every vertical wheel move over the
  // board into horizontal scroll, which broke scrolling the page — removed.)

  const debouncedSearch = H.debounce((value) => ObeyaState.setSearch(value), 200);
  // De relatiekeuze bevat elk item van het bord. Het zoekveld ernaast bouwt
  // de lijst opnieuw op uit het <template> met de volledige set, in plaats
  // van opties te verbergen: Safari negeert `hidden` op opties in een select.
  // Alle zoekwoorden moeten voorkomen, in het item of in de themanaam, dus
  // "mr wcag" geeft de meetbare resultaten over WCAG.
  function filterRelationOptions(input) {
    const select = document.getElementById(input.dataset.relationFilter);
    const template = document.querySelector(`template[data-relation-options="${input.dataset.relationFilter}"]`);
    if (!select || !template) return;
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    const previous = select.value;
    const groups = [];
    let matches = 0;
    template.content.querySelectorAll('optgroup').forEach((group) => {
      const theme = group.label.toLowerCase();
      const options = Array.from(group.querySelectorAll('option'))
        .filter((o) => words.every((w) => o.textContent.toLowerCase().includes(w) || theme.includes(w)));
      if (!options.length) return;
      matches += options.length;
      const clone = group.cloneNode(false);
      options.forEach((o) => clone.appendChild(o.cloneNode(true)));
      groups.push(clone);
    });
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = words.length ? `${matches} gevonden — kies een item…` : 'Kies een item…';
    select.replaceChildren(placeholder, ...groups);
    if (matches === 1) select.value = select.querySelector('optgroup option').value;
    else if (previous && select.querySelector(`option[value="${CSS.escape(previous)}"]`)) select.value = previous;
  }

  // Zachte signalen bij het formuleren (ObeyaModal.formulationSignal), bij het
  // verlaten van het veld. Alleen bij een andere tekst opnieuw schrijven, anders
  // verdwijnt "Zo laten" onder de muis vandaan. Verlaat je het veld met een
  // klik, dan pas na die klik: anders schuift het formulier onder de muis en
  // valt een klik op bijv. Opslaan ernaast (review UX-designer).
  let muisIngedrukt = false;
  document.addEventListener('pointerdown', () => { muisIngedrukt = true; }, true);
  document.addEventListener('pointerup', () => { muisIngedrukt = false; }, true);
  root.addEventListener('focusout', (e) => {
    const plek = e.target.id ? document.getElementById(`${e.target.id}-signal`) : null;
    if (!plek || plek.dataset.dismissed) return;
    const html = ObeyaModal.signalHtml(plek.dataset.signal, e.target.value, e.target.id);
    if (plek.dataset.shown === html) return;
    const toon = () => { if (plek.dataset.dismissed) return; plek.dataset.shown = html; plek.innerHTML = html; };
    if (muisIngedrukt) document.addEventListener('pointerup', () => setTimeout(toon, 0), { once: true, capture: true });
    else toon();
  });

  root.addEventListener('input', (e) => {
    if (e.target.id === 'f-kleur-kiezer') { eigenKleur(e.target, false); return; }
    if (e.target.id === 'combo-owner-search') { filterEigenaren(e.target); return; }
    if (e.target.id === 'f-feedback-text') feedbackTyping(e.target);
    if (e.target.id === 'filter-search') {
      debouncedSearch(e.target.value);
    }
    if (e.target.matches('[data-relation-filter]')) {
      filterRelationOptions(e.target);
    }
    // Meerdere meetbare resultaten: de telling loopt mee. De tekst gaat stil
    // mee in het venster (zonder opnieuw te tekenen), zodat hij een
    // tussentijdse render overleeft.
    if (e.target.id === 'f-bulk-names') {
      const sel = ObeyaState.getSelection();
      if (sel && sel.type === 'bulkResults') {
        sel.context.text = e.target.value;
        const voorbeeld = document.getElementById('f-bulk-preview');
        if (voorbeeld) voorbeeld.textContent = ObeyaModal.bulkPreview(ObeyaState.getDataset(), sel.context.objectiveId, e.target.value, sel.context.measurableResultId || null);
      }
    }
  });

  // Muurvellen: de vellen buiten de app klaarzetten, het afdrukvenster openen
  // en daarna weer opruimen.
  // Het teamplan als dia's (js/deck.js), via dezelfde afdrukroute.
  function handlePrintDeck() {
    const html = ObeyaDeck.render(ObeyaState.getDataset());
    ObeyaState.closeSelection();
    ObeyaPrint.prepare(html, null, ObeyaDeck.pageCss());
    window.addEventListener('afterprint', () => ObeyaPrint.cleanup(), { once: true });
    window.print();
  }

  function handlePrintSheets(form) {
    const sheets = Array.from(form.querySelectorAll('input[name="print-sheet"]:checked')).map((i) => i.value);
    if (!sheets.length) { alert('Kies minstens één vel.'); return; }
    const format = val('f-print-format') || 'A1';
    const html = ObeyaPrint.render(ObeyaState.getDataset(), { sheets, format, themeId: val('f-print-theme') || null });
    ObeyaState.closeSelection();
    ObeyaPrint.prepare(html, format);
    window.addEventListener('afterprint', () => ObeyaPrint.cleanup(), { once: true });
    window.print();
  }

  // Een klik buiten het statuspaneel van het team sluit het.
  document.addEventListener('click', (e) => {
    const paneel = document.querySelector('.team-status__menu[open]');
    if (paneel && !paneel.contains(e.target)) paneel.open = false;
  });

  root.addEventListener('submit', (e) => {
    if (e.target.closest('[data-action="feedback-form"]')) {
      e.preventDefault();
      submitFeedback();
      return;
    }
    if (e.target.closest('[data-action="review-note"]')) {
      e.preventDefault();
      const note = document.getElementById('rv-note');
      if (note && note.value.trim()) addReviewNote(note.value);
      const n = document.getElementById('rv-note');
      if (n) n.focus();
      return;
    }
    if (e.target.closest('[data-action="review-start"]')) {
      e.preventDefault();
      ObeyaState.startReview({ themeId: val('rv-scope-theme'), owner: val('rv-scope-owner') });
      focusReviewItem();
      return;
    }

    const boardForm = e.target.closest('[data-action="save-board-settings"]');
    if (boardForm) {
      e.preventDefault();
      if (!val('f-board-name').trim()) { alert('Geef het bord een naam.'); return; }
      if (invalidRow(boardForm.querySelectorAll('.framework-row'), (r) => r.querySelector('[data-framework-field="name"], [id^="f-framework-name-"]'), 'Geef elk kader met een link of uitleg ook een naam.')) return;
      ObeyaState.mutate((ds) => {
        ObeyaData.setBoardSettings(ds, { name: val('f-board-name'), vision: val('f-board-vision') });
        // Alleen wat in het formulier stond: een principe dat intussen via het
        // team binnenkwam, staat er niet in en blijft zoals het is.
        ObeyaData.getPrinciples(ds).filter((p) => document.getElementById(`f-principle-name-${p.id}`)).forEach((p) => {
          ObeyaData.updatePrinciple(ds, p.id, { name: val(`f-principle-name-${p.id}`), description: val(`f-principle-desc-${p.id}`) });
        });
        root.querySelectorAll('.modal [data-principle-new]').forEach((rij) => {
          const veld = (naam) => (rij.querySelector(`[data-principle-field="${naam}"]`) || {}).value || '';
          ObeyaData.addPrinciple(ds, { name: veld('name'), description: veld('description') });
        });
        // De kaders op dezelfde manier: alleen wat in het formulier stond.
        ObeyaData.getFrameworks(ds).filter((k) => document.getElementById(`f-framework-name-${k.id}`)).forEach((k) => {
          ObeyaData.updateFramework(ds, k.id, { name: val(`f-framework-name-${k.id}`), url: val(`f-framework-url-${k.id}`), description: val(`f-framework-desc-${k.id}`) });
        });
        root.querySelectorAll('.modal [data-framework-new]').forEach((rij) => {
          const veld = (naam) => (rij.querySelector(`[data-framework-field="${naam}"]`) || {}).value || '';
          ObeyaData.addFramework(ds, { name: veld('name'), url: veld('url'), description: veld('description') });
        });
        // Wat met Weghalen uit het formulier ging.
        weggehaald(boardForm.querySelector('.principles-form:not(.frameworks-form)')).forEach((pid) => ObeyaData.removePrinciple(ds, pid));
        weggehaald(boardForm.querySelector('.frameworks-form')).forEach((kid) => ObeyaData.removeFramework(ds, kid));
        // Het pictogram, als dat in het formulier staat (in Instellingen).
        const icoon = root.querySelector('.modal input[name="favicon"]:checked');
        if (icoon && icoon.value !== ObeyaData.getFavicon(ds).kind || (icoon && icoon.value === 'custom' && val('f-favicon-data'))) {
          ObeyaData.setFavicon(ds, { kind: icoon.value, dataUrl: val('f-favicon-data') || ObeyaData.getFavicon(ds).href });
        }
      }, 'bord instellen');
      afterSettingsSave('Bord opgeslagen');
      return;
    }

    const displayForm = e.target.closest('[data-action="save-display-settings"]');
    if (displayForm) {
      e.preventDefault();
      const kleur = (k) => val(`f-display-color-${k}`);
      const fields = {
        stickyColors: (displayForm.querySelector('input[name="display-colors"]:checked') || {}).value,
        typeColors: { objective: kleur('objective'), measurableResult: kleur('measurableResult'), project: kleur('project'), action: kleur('action') },
        defaultDetail: val('f-display-detail'),
        tilt: !!document.getElementById('f-display-tilt').checked,
        chainLayout: val('f-display-layout'),
        hiddenViews: Array.from(displayForm.querySelectorAll('input[name="display-view"]:not(:checked)'), (i) => i.value),
        quietStatus: !!(document.getElementById('f-display-quiet') || {}).checked,
        documentsAudience: (document.getElementById('f-display-docs-confirmers') || {}).checked === false ? 'everyone' : 'confirmers',
      };
      ObeyaState.mutate((ds) => ObeyaData.setDisplaySettings(ds, fields), 'weergave van de muur');
      // Het nieuwe standaardniveau en de nieuwe indeling meteen laten gelden.
      ObeyaState.setCanvasDetail(null);
      ObeyaState.setChainLayout(null);
      afterSettingsSave('Weergave opgeslagen');
      return;
    }

    if (e.target.closest('[data-action="inbox-new-form"]')) {
      e.preventDefault();
      const fields = { what: val('f-inbox-what'), why: val('f-inbox-why') };
      if (!fields.what.trim()) { ObeyaState.updateSelectionContext({ ...fields, error: 'Vul in wat het is.' }); return; }
      ObeyaState.updateSelectionContext({ ...fields, busy: true, error: '' });
      ObeyaState.addInboxItem(fields).then((res) => {
        if (res.ok) closeModal();
        else ObeyaState.updateSelectionContext({ busy: false, error: ObeyaInboxView.foutTekst(res) });
      });
      return;
    }
    const triageForm = e.target.closest('[data-action="inbox-triage-form"]');
    if (triageForm) {
      e.preventDefault();
      handleInboxTriage(triageForm);
      return;
    }

    const printForm = e.target.closest('[data-action="print-sheets-form"]');
    if (printForm) {
      e.preventDefault();
      handlePrintSheets(printForm);
      return;
    }
    const mergeForm = e.target.closest('[data-action="resolve-merge"]');
    if (mergeForm) {
      e.preventDefault();
      handleResolveMerge(mergeForm);
      return;
    }

    const noteForm = e.target.closest('[data-action="add-note"]');
    if (noteForm) {
      e.preventDefault();
      const text = val('f-note-text').trim();
      const author = val('f-note-author').trim();
      const type = val('f-note-type');
      if (!text || !author) return;
      H.setLastAuthor(author);
      const objectiveId = noteForm.dataset.objectiveId;
      const relatedItemId = noteForm.dataset.relatedId;
      ObeyaState.mutate((ds) => ObeyaData.createNote(ds, objectiveId, { text, author, type, relatedItemId }));
      ObeyaState.updateSelectionContext({ noteForm: false });
      const knop = document.getElementById('toggle-note-form');
      if (knop) knop.focus();
      return;
    }

    // + Toevoegen: met de gekozen soort en plek het gewone formulier openen.
    const newItemForm = e.target.closest('[data-action="new-item-continue"]');
    if (newItemForm) {
      e.preventDefault();
      const kind = (newItemForm.querySelector('input[name="new-kind"]:checked') || {}).value;
      const plek = val('f-new-parent');
      const context = ObeyaModal.newItemContext(ObeyaState.getDataset(), kind, plek);
      if (!context) return;
      ObeyaState.openCanvasNode(plek.slice(plek.indexOf(':') + 1));
      ObeyaState.select(kind, null, 'new', context);
      const veld = document.getElementById(kind === 'objective' ? 'f-title' : 'f-name') || document.getElementById('f-title');
      if (veld) veld.focus();
      return;
    }

    const relationForm = e.target.closest('[data-action="add-relation"]');
    if (relationForm) {
      e.preventDefault();
      const itemId = relationForm.dataset.itemId;
      const soort = relationForm.querySelector('input[name="relation-type"]:checked');
      const type = soort && soort.value === 'related' ? 'related' : 'contributes';
      const select = relationForm.querySelector('select');
      const noteInput = relationForm.querySelector('input[type="text"]');
      const targetId = select ? select.value : '';
      if (!targetId) return;
      const note = noteInput ? noteInput.value.trim() : '';
      let created = null;
      ObeyaState.mutate((ds) => { created = ObeyaData.createRelation(ds, { from: itemId, to: targetId, type, note }); }, 'relatie toevoegen');
      if (!created) { alert('Deze koppeling bestaat al.'); return; }
      // Formulier dicht, de focus op de nieuwe rij en een melding.
      const info = ObeyaData.describeItem(ObeyaState.getDataset(), targetId);
      ObeyaState.updateSelectionContext({ linking: false });
      const rij = root.querySelector(`.relations [data-open$=":${CSS.escape(targetId)}"]`);
      if (rij) rij.focus();
      meldKoppeling(`Gekoppeld aan ${info ? info.label : 'het item'}.`);
      return;
    }

    const statusLabelsForm = e.target.closest('[data-action="save-status-labels"]');
    if (statusLabelsForm) {
      e.preventDefault();
      const inputs = Array.from(statusLabelsForm.querySelectorAll('[data-status-label]'));
      ObeyaState.mutate((ds) => {
        inputs.forEach((inp) => {
          ObeyaData.setStatusLabel(ds, inp.dataset.entityType, inp.dataset.statusKey, inp.value);
        });
      });
      afterSettingsSave('Statuslabels opgeslagen');
      return;
    }

    const ownerForm = e.target.closest('[data-action="add-owner-form"]');
    if (ownerForm) {
      e.preventDefault();
      const name = val('f-new-owner').trim();
      if (!name) return;
      let ok = false;
      ObeyaState.mutate((ds) => { ok = ObeyaData.addOwner(ds, name); });
      if (!ok) alert('Deze eigenaar staat al in de lijst.');
      return;
    }

    const rejectForm = e.target.closest('[data-action="reject-change-form"]');
    if (rejectForm) {
      e.preventDefault();
      const res = ObeyaState.rejectChange(rejectForm.dataset.changeId, val('f-reject-reason'));
      if (!res.ok) {
        alert(REVIEW_FOUT[res.error] || 'Afwijzen lukte niet.');
        const veld = document.getElementById('f-reject-reason');
        if (veld) veld.focus();
        return;
      }
      focusAfterReview();
      return;
    }

    const roleForm = e.target.closest('[data-action="add-role-form"]');
    if (roleForm) {
      e.preventDefault();
      const name = val('f-new-role').trim();
      if (!name) return;
      let ok = null;
      ObeyaState.mutate((ds) => { ok = ObeyaData.addRole(ds, name); }, 'rol toegevoegd');
      if (!ok) alert('Deze rol staat al in de lijst.');
      else { const veld = document.getElementById('f-new-role'); if (veld) veld.focus(); }
      return;
    }

    const groupForm = e.target.closest('[data-action="add-role-group-form"]');
    if (groupForm) {
      e.preventDefault();
      const name = val('f-new-role-group').trim();
      if (!name) return;
      let ok = null;
      ObeyaState.mutate((ds) => { ok = ObeyaData.addRoleGroup(ds, name); }, 'groep toegevoegd');
      if (!ok) alert('Deze groep bestaat al.');
      else { const veld = document.getElementById('f-new-role-group'); if (veld) veld.focus(); }
      return;
    }

    const personForm = e.target.closest('[data-action="person-form"]');
    if (personForm) {
      e.preventDefault();
      const oud = personForm.dataset.owner;
      const naam = personForm.querySelector('input[name="name"]').value.trim();
      const roles = Array.from(personForm.querySelectorAll('input[name="role"]:checked')).map((i) => i.value);
      const github = personForm.querySelector('input[name="github"]').value;
      // Eerst controleren, zodat er niets half wordt opgeslagen.
      const ds0 = ObeyaState.getDataset();
      if (!naam) { alert('Geef een naam op.'); return; }
      if (naam !== oud && ObeyaData.getOwnerOptions(ds0).some((o) => o !== oud && o.toLowerCase() === naam.toLowerCase())) {
        alert('Er bestaat al een andere eigenaar met deze naam.');
        return;
      }
      const ander = ObeyaData.personForLogin(ds0, github);
      if (ander && ander !== oud) { alert(`Deze GitHub-login hoort al bij ${ander}.`); return; }
      const me = ObeyaState.getMe();
      ObeyaState.mutate((ds) => {
        if (naam !== oud) ObeyaData.renameOwner(ds, oud, naam);
        ObeyaData.setPerson(ds, naam, { roles, github });
      }, naam !== oud ? `eigenaar ${oud} wordt ${naam}` : `${naam} bewerkt`);
      // "Jij bent" gaat mee met de nieuwe naam.
      if (naam !== oud && me && me.source === 'chosen' && me.name === oud) ObeyaState.setMe(naam);
      ObeyaState.updateSelectionContext({ person: null });
      focusPersonButton(naam);
      afterSettingsSave(`${naam} opgeslagen`);
      return;
    }

    const gitConfigForm = e.target.closest('[data-action="git-save-config-form"]');
    if (gitConfigForm) {
      e.preventDefault();
      saveGitConfig();
      return;
    }

    const noteEditForm = e.target.closest('[data-action="save-note-edit"]');
    if (noteEditForm) {
      e.preventDefault();
      const id = noteEditForm.dataset.id;
      const text = val(`f-note-edit-text-${id}`).trim();
      const author = val(`f-note-edit-author-${id}`).trim();
      const type = val(`f-note-edit-type-${id}`);
      if (!text || !author) return;
      ObeyaState.mutate((ds) => ObeyaData.updateNote(ds, id, { text, author, type }));
      ObeyaState.stopEditNote();
      return;
    }
  });

  // -----------------------------------------------------------------------
  // Boot
  // -----------------------------------------------------------------------

  ObeyaState.subscribe(render);
  // Op het oefenbord (js/oefenbord.js) geen melding om te installeren, en geen
  // melding van een nieuwe versie: verversen zou het oefenen wissen.
  const opOefenbord = typeof ObeyaOefenbord !== 'undefined' && ObeyaOefenbord.actief;
  // De melding om de app te installeren tekent mee als de browser zegt dat het kan.
  if (!opOefenbord) ObeyaInstall.init(() => render());
  // Een nieuwere versie van de app online: een melding met Verversen.
  if (!opOefenbord) ObeyaUpdate.init(OBEYA_APP_VERSION, () => render());
  // Na Verversen het kenmerk uit het adres halen (zie js/update-check.js).
  // Andere kenmerken (zoals ?oefenbord) blijven staan.
  if (/[?&]ververs=/.test(location.search)) {
    const rest = location.search.slice(1).split('&').filter((d) => d && !/^ververs=/.test(d)).join('&');
    try { history.replaceState(history.state, '', location.pathname + (rest ? `?${rest}` : '') + location.hash); } catch (e) { /* laat staan */ }
  }
  // Vanzelf ophalen (idee 124): elke 30 seconden zolang de app in beeld is,
  // en meteen bij terugkeren. Niet als iemand typt, kiest of sleept: dan
  // meldt de wolk het alleen (de regels voor wat veilig is staan in
  // ObeyaState.autoPull).
  const OPHAAL_INTERVAL = 30 * 1000;
  let ophalenBezig = false;
  function bezigMetInvoer() {
    const a = document.activeElement;
    if (a && a.matches && a.matches('input, textarea, select, [contenteditable="true"], [contenteditable=""]')) return true;
    // Slepen op de muur (js/wall.js), het paneel van de wolk, of een blad
    // van onderen (telefoon: filter, menu).
    return !!document.querySelector('.is-drag-chosen, .is-dragging, .team-status__menu[open], [aria-modal="true"]');
  }
  // Vanzelf delen (stap 2.2b): elke 15 seconden kijken of er een minuut
  // niets veranderde; de regels voor wanneer het veilig is, staan in
  // ObeyaState.autoShare. Niet op het oefenbord.
  const DEEL_INTERVAL = 15 * 1000;
  let delenBezig = false;
  async function vanzelfDelen() {
    if (delenBezig || document.visibilityState === 'hidden') return;
    delenBezig = true;
    try {
      await ObeyaState.autoShare({ magNu: () => !bezigMetInvoer() && !ophalenBezig });
    } catch (err) {
      console.warn('Vanzelf delen mislukte:', err);
    } finally {
      delenBezig = false;
    }
  }

  async function vanzelfOphalen() {
    if (ophalenBezig || document.visibilityState === 'hidden') return;
    ophalenBezig = true;
    try {
      await ObeyaState.autoPull({ magNu: () => !bezigMetInvoer() });
    } catch (err) {
      console.warn('Vanzelf ophalen mislukte:', err);
    } finally {
      ophalenBezig = false;
    }
  }

  ObeyaState.init()
    .then(() => {
      applyUrl();
      adresActief = true;
      syncUrl(true);
      render();
      if (!opOefenbord) {
        setInterval(vanzelfOphalen, OPHAAL_INTERVAL);
        setInterval(vanzelfDelen, DEEL_INTERVAL);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') vanzelfOphalen(); });
      }
      ObeyaRondleiding.init();
      ObeyaPlanningDrag.init(root, {
        enabled: () => !ObeyaState.isPresentationMode() && ObeyaState.getView() === 'timeline' && ObeyaState.getTimelineMode() === 'planning',
        commit: planningOpslaan,
        cancel: () => render(),
      });
      window.addEventListener('hashchange', () => {
        // Een adres dat de app zelf net zette, hoeft niet opnieuw te worden
        // toegepast (dat zou de focus van bijvoorbeeld een kop in Hulp wegnemen).
        if (location.hash === ObeyaRouter.toHash(huidigScherm())) return;
        applyUrl();
        syncUrl(true);
      });
    })
    .catch(showFatalError);
})();
