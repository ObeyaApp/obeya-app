// js/feedback.js
// Feedback en ideeën vanuit de app (idee 100, 1 december 2026): een issue in
// het data-repo met het label "feedback", een label voor de soort en een voor
// het tabblad, en de plek in de app in de tekst. Nooit het label "inbox":
// feedback is geen nieuw werk voor het bord. Advies UX-designer (één tekstvak,
// context ingeklapt, vergelijkbare feedback terwijl je typt) en data-guardian
// (vaste labels, geen token of dataset in de tekst, geen actieve @mention,
// naam van een item alleen als je dat aanvinkt). Puur: in Node te testen.

const ObeyaFeedback = (function () {
  'use strict';

  const LABEL = 'feedback';
  const MAX_TEKST = 4000;
  const SOORTEN = [
    ['idee', 'Idee'],
    ['probleem', 'Iets werkt niet'],
    ['opmerking', 'Opmerking'],
  ];
  // Alleen deze tabbladen worden een label; iets anders wordt "overig".
  const TABBLADEN = ['board', 'canvas', 'list', 'matrix', 'execution', 'timeline', 'agenda', 'teamplan', 'documents', 'help'];

  function soortLabel(soort) {
    const s = SOORTEN.find(([k]) => k === soort);
    return s ? s[1] : 'Opmerking';
  }

  // bord: de naam van het data-repo, zodat feedback van alle borden in één
  // overzicht van de organisatie te herkennen is (idee 113).
  function labels(soort, view, bord) {
    const s = SOORTEN.some(([k]) => k === soort) ? soort : 'opmerking';
    const t = TABBLADEN.includes(view) ? view : 'overig';
    const b = String(bord || '').toLowerCase().replace(/[^a-z0-9._-]+/g, '-').slice(0, 44);
    return [LABEL, `feedback:${s}`, `tabblad:${t}`, ...(b ? [`bord:${b}`] : [])];
  }

  // Een @naam of #12 in vrije tekst maakt op GitHub een melding of een
  // verwijzing; een onzichtbaar teken erachter voorkomt dat.
  function onschadelijk(tekst) {
    return String(tekst || '')
      .replace(/@(?=[A-Za-z0-9-])/g, '@​')
      .replace(/#(?=\d)/g, '#​');
  }

  function titel(soort, tekst) {
    const eerste = String(tekst || '').trim().split('\n')[0].replace(/\s+/g, ' ');
    const kort = eerste.length > 80 ? `${eerste.slice(0, 77).trimEnd()}…` : eerste;
    return `${soortLabel(soort)}: ${onschadelijk(kort)}`;
  }

  // ctx: { viewLabel, view, detail (lens/indeling), filters: [tekst], item:
  // { type, typeLabel, id, name } | null, withItemName, width, version, me }.
  function contextRegels(ctx) {
    const c = ctx || {};
    const regels = [`Tabblad: ${c.viewLabel || c.view || 'onbekend'}${c.detail ? ` (${c.detail})` : ''}`];
    regels.push(`Filters: ${c.filters && c.filters.length ? c.filters.join('; ') : 'geen'}`);
    if (c.item) regels.push(`Laatst geopend: ${c.item.typeLabel || c.item.type}${c.withItemName && c.item.name ? ` "${c.item.name}"` : ''} (${c.item.id})`);
    if (c.width) regels.push(`Schermbreedte: ${c.width} px`);
    if (c.version) regels.push(`Versie: ${c.version}`);
    if (c.me) regels.push(`Ingediend als: ${c.me} (gekozen in de app, niet gecontroleerd)`);
    return regels;
  }

  function newIssue(fields) {
    const f = fields || {};
    const tekst = String(f.text || '').trim().slice(0, MAX_TEKST);
    if (!tekst) return null;
    const body = [
      onschadelijk(tekst),
      '---',
      '**Waar in de app**',
      contextRegels(f.context).map((r) => `- ${onschadelijk(r)}`).join('\n'),
      `_Ingediend via de feedbackknop van het Obeya-bord${f.login ? ` door ${onschadelijk('@' + f.login)}` : ''}._`,
    ].join('\n\n');
    return { title: titel(f.soort, tekst), body, labels: labels(f.soort, f.context && f.context.view, f.board) };
  }

  // Een issue-adres om zonder verbinding via GitHub in te dienen.
  function newIssueUrl(repoUrl, issue) {
    const basis = String(repoUrl || '').replace(/\/+$/, '');
    if (!basis || !issue) return '';
    const q = (s) => encodeURIComponent(s);
    return `${basis}/issues/new?title=${q(issue.title)}&body=${q(issue.body)}&labels=${q(issue.labels.join(','))}`;
  }

  function fromIssues(issues) {
    return (issues || [])
      .filter((i) => i && !i.pull_request)
      .map((i) => {
        const namen = (i.labels || []).map((l) => (typeof l === 'string' ? l : l && l.name)).filter(Boolean);
        const tab = namen.find((n) => n.startsWith('tabblad:'));
        const soort = namen.find((n) => n.startsWith('feedback:'));
        return {
          number: i.number,
          title: String(i.title || '').trim(),
          url: i.html_url || '',
          view: tab ? tab.slice('tabblad:'.length) : '',
          kind: soort ? soort.slice('feedback:'.length) : '',
          // Alleen wat de indiener schreef: de tekst vóór de context van de app.
          text: String(i.body || '').split(/\n+---\n/)[0].replace(/\u200b/g, '').trim(),
          author: i.user && i.user.login ? i.user.login : '',
          comments: i.comments || 0,
          createdAt: String(i.created_at || '').slice(0, 10),
        };
      });
  }

  // Waren de labels er na het aanmaken? Zonder push-rechten laat GitHub ze
  // zonder melding weg, en dan vindt de controle op dubbel indienen het niet.
  function labelsKwijt(issue) {
    const namen = ((issue && issue.labels) || []).map((l) => (typeof l === 'string' ? l : l && l.name));
    return !namen.includes(LABEL);
  }

  const STOP = new Set(['de', 'het', 'een', 'en', 'van', 'in', 'op', 'is', 'dat', 'die', 'te', 'met', 'voor', 'niet', 'ik', 'je', 'we', 'er', 'als', 'aan', 'bij', 'ook', 'om', 'dan', 'of', 'wel', 'nog', 'zou', 'kan', 'moet', 'wordt', 'idee', 'opmerking']);
  function woorden(tekst) {
    return new Set(String(tekst || '').toLowerCase().split(/[^a-z0-9à-ÿ]+/).filter((w) => w.length >= 3 && !STOP.has(w)));
  }

  // Wat lijkt op wat je typt: titels met gemeenschappelijke woorden, die van
  // hetzelfde tabblad eerst. Zonder tekst: alles van dit tabblad.
  function similar(items, tekst, view, max) {
    const lijst = items || [];
    const w = woorden(tekst);
    if (!w.size) return lijst.filter((i) => i.view === view).slice(0, max || 5);
    return lijst
      .map((i) => {
        const t = woorden(i.title);
        let n = 0;
        w.forEach((x) => { if (t.has(x)) n += 1; });
        return { i, n: n + (n && i.view === view ? 0.5 : 0) };
      })
      .filter((x) => x.n >= 1)
      .sort((a, b) => b.n - a.n)
      .slice(0, max || 5)
      .map((x) => x.i);
  }

  return { LABEL, SOORTEN, TABBLADEN, soortLabel, MAX_TEKST, labels, titel, newIssue, newIssueUrl, fromIssues, labelsKwijt, similar, contextRegels, onschadelijk };
})();
