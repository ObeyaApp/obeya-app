// js/router.js
// Navigatie in de URL (idee 82). Het deel na de # zegt welk scherm open is:
// #/agenda, #/stukken/2026-11-11-doeltitels, #/hulp/agenda. Zo kun je een
// link delen, werken Vorige en Volgende van de browser, en blijft het werken
// als index.html van schijf wordt geopend (file://), omdat er geen server aan
// te pas komt.
//
// Puur: alleen de vertaling tussen scherm en adres. Het lezen en zetten van
// location gebeurt in app.js.

const ObeyaRouter = (function () {
  'use strict';

  const PADEN = {
    board: 'bord',
    canvas: 'samenhang',
    list: 'lijst',
    matrix: 'verbindingen',
    execution: 'uitvoering',
    timeline: 'tijdlijn',
    agenda: 'agenda',
    teamplan: 'teamplan',
    documents: 'stukken',
    help: 'hulp',
  };
  const WEERGAVEN = Object.fromEntries(Object.entries(PADEN).map(([view, pad]) => [pad, view]));

  // Alleen een gewone bestandsnaam: geen mappen, geen ".." en geen vreemde tekens.
  const NAAM = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
  const STUKKEN = 'stukken/';
  // Een link naar een bord (idee 113): #/verbinden/<organisatie>/<repo> opent het
  // verbindingsvenster met dat adres ingevuld. Namen zoals GitHub ze toestaat.
  const EIGENAAR = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
  const REPO = /^[A-Za-z0-9._-]{1,100}$/;

  function decode(deel) {
    try { return decodeURIComponent(deel); } catch (e) { return ''; }
  }

  function toHash(scherm) {
    const view = PADEN[scherm.view] ? scherm.view : 'board';
    if (view === 'documents' && scherm.doc) {
      const naam = scherm.doc.replace(/^stukken\//, '').replace(/\.md$/, '');
      return `#/stukken/${encodeURIComponent(naam)}`;
    }
    if (view === 'help' && scherm.helpPage) return `#/hulp/${encodeURIComponent(scherm.helpPage)}`;
    if (view === 'timeline' && scherm.timelineMode === 'planning') return '#/tijdlijn/planning';
    return `#/${PADEN[view]}`;
  }

  // De link voor teamleden: het adres van de app met het bord erachter.
  function connectLink(basis, owner, repo) {
    if (!EIGENAAR.test(String(owner || '')) || !REPO.test(String(repo || '')) || String(repo).includes('..')) return '';
    return `${String(basis || '').replace(/#.*$/, '')}#/verbinden/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  }

  // Geeft { view, doc, helpPage, timelineMode } terug, of { connect: { owner, repo } } bij
  // een link naar een bord, of null als het adres geen scherm is.
  function fromHash(hash) {
    const delen = String(hash || '').replace(/^#\/?/, '').split('/').filter(Boolean);
    if (!String(hash || '').startsWith('#/') || !delen.length) return null;
    if (decode(delen[0]).toLowerCase() === 'verbinden') {
      const owner = delen.length === 3 ? decode(delen[1]) : '';
      const repo = delen.length === 3 ? decode(delen[2]) : '';
      return EIGENAAR.test(owner) && REPO.test(repo) && !repo.includes('..') ? { connect: { owner, repo } } : null;
    }
    const view = WEERGAVEN[decode(delen[0]).toLowerCase()];
    if (!view) return null;
    const naam = delen.length === 2 ? decode(delen[1]) : '';
    const geldig = NAAM.test(naam) && !naam.includes('..');
    const scherm = {
      view,
      doc: view === 'documents' && geldig ? `${STUKKEN}${naam}.md` : null,
      helpPage: view === 'help' && geldig ? naam : null,
    };
    // De planning in de Tijdlijn (idee 130): #/tijdlijn/planning.
    if (view === 'timeline' && naam.toLowerCase() === 'planning') scherm.timelineMode = 'planning';
    return scherm;
  }

  return { toHash, fromHash, connectLink };
})();
