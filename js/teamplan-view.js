// js/teamplan-view.js
// Het tabblad Teamplan: het plan als leesbare pagina, uit dezelfde selectie
// als de presentatie (ObeyaData.teamPlan, het vinkje "In teamplan"). Bovenaan
// wat aandacht vraagt, daaronder per thema de doelen met hun meetbare
// resultaten en projecten uit het plan. Alleen bekijken: het vinkje zet je in
// het detailscherm. Geen acties en geen notities; de status is die van het
// bord, er wordt niets opnieuw uitgerekend. Advies obeya-coach, ux-designer
// en teamcoördinator (1 december 2026).

const ObeyaTeamPlanView = (function () {
  'use strict';

  const H = ObeyaUI;
  const D = ObeyaData;
  const esc = (s) => H.escapeHtml(s == null ? '' : String(s));

  const TYPE = { objective: 'Doel', measurableResult: 'Meetbaar resultaat', project: 'Project' };

  function naam(item) {
    return item.title || item.name || '';
  }

  function eigenaar(item) {
    return item.owner
      ? `<span class="teamplan__owner">${esc(item.owner)}</span>`
      : '<span class="teamplan__owner teamplan__owner--none">Geen eigenaar</span>';
  }

  // Eén regel in een aandachtslijst: wat, waar, waarom, wie.
  function aandachtRegel(dataset, { theme, objective, type, item }, redenen) {
    const lijst = (Array.isArray(redenen) ? redenen : [redenen]).filter(Boolean);
    return `
      <li class="timeline-item" data-open="${type}:${esc(item.id)}" tabindex="0" role="button" aria-label="${esc(`${TYPE[type]}: ${naam(item)}`)}">
        <div class="timeline-item__date">${TYPE[type]}</div>
        <div class="timeline-item__body">
          <div class="timeline-item__head">
            ${H.statusPill(item.status, { compact: true, entityType: type })}
            <span class="muted">${H.themeSwatch(theme)} ${esc(theme.name)} / ${esc(objective.title)}</span>
            ${lijst.map((r) => `<span class="relation-tag relation-tag--unmapped">${esc(r)}</span>`).join('')}
            <span class="agenda-owner">${esc(item.owner ? `Eigenaar: ${item.owner}` : 'Geen eigenaar')}</span>
          </div>
          <p class="timeline-item__text">${esc(naam(item))}</p>
        </div>
      </li>`;
  }

  // Inklappen (vraag David, 9 december 2026): een knop in de kop, zodat de
  // kop met het aantal blijft staan en de lijst verdwijnt; het blok buiten
  // het plan klapt mee in.
  function aandachtSectie(dataset, plan, open) {
    const afwijkingen = D.teamPlanAttention(dataset, plan);
    const gaten = D.teamPlanGaps(dataset, plan);
    const buiten = D.redOutsideTeamPlan(dataset);
    // Eén regel per item, met al zijn redenen; afwijkingen eerst (rood, te
    // laat, aandacht), daarna wat alleen een gat heeft.
    const perItem = new Map();
    const voegToe = (x, reden) => {
      const sleutel = `${x.type}:${x.item.id}`;
      if (!perItem.has(sleutel)) perItem.set(sleutel, { x, redenen: [] });
      if (reden) perItem.get(sleutel).redenen.push(reden);
    };
    afwijkingen.forEach((a) => voegToe(a, a.late ? 'te laat' : ''));
    gaten.forEach((g) => voegToe(g, g.gap));
    const regels = [...perItem.values()].map(({ x, redenen }) => aandachtRegel(dataset, x, redenen));
    return `
      <section class="modal-section teamplan__attention${open ? '' : ' teamplan__attention--dicht'}" aria-labelledby="tp-aandacht">
        <div class="modal-section__head">
          <h3 id="tp-aandacht">Wat aandacht vraagt in het teamplan (${regels.length})</h3>
          <button type="button" class="btn btn--small" id="tp-aandacht-knop" data-action="toggle-teamplan-attention" aria-expanded="${open}" aria-controls="tp-aandacht-inhoud">${H.icon(open ? 'chevron-up' : 'chevron-down', { size: 16 })} ${open ? 'Inklappen' : 'Uitklappen'}</button>
        </div>
        <div id="tp-aandacht-inhoud"${open ? '' : ' hidden'}>
        ${regels.length
          ? `<ul class="timeline-list">${regels.join('')}</ul>`
          : '<p class="muted">Niets in het teamplan staat buiten koers, op aandacht nodig of te laat, en alles heeft een eigenaar.</p>'}
        ${buiten.length ? `
        <details class="gap-group" id="tp-buiten">
          <summary>Buiten het teamplan ${buiten.length === 1 ? 'staat ook 1 item' : `staan ook ${buiten.length} items`} buiten koers</summary>
          <ul class="timeline-list">${buiten.map((b) => aandachtRegel(dataset, b, '')).join('')}</ul>
        </details>` : ''}
        </div>
      </section>`;
  }

  // De opbouw zoals het team het plan aan de afdeling presenteert (idee 108,
  // gekozen door David op 3 december 2026): per thema de speerpunten (doelen),
  // genummerd, met eronder het werk als korte regels; een meetbaar resultaat
  // alleen als het team het aanvinkt, als "klaar als"-regel bij het doel.
  function werkRegel(dataset, p) {
    return `<li class="speerpunt__werk">
        <button type="button" class="teamplan__name teamplan__name--werk" data-open="project:${esc(p.id)}">${esc(p.name)}</button>
        ${H.workTypeBadge(p)}
        <span class="speerpunt__meta">${H.statusPill(p.status, { compact: true, entityType: 'project' })}${eigenaar(p)}</span>
      </li>`;
  }

  function resultaatRegel(dataset, m) {
    const extra = [m.periodYear ? D.formatPeriod(m.periodYear, m.periodQuarter) : '', D.valueText(m) ? `stand ${D.valueText(m, { noDate: true })}` : ''].filter(Boolean).join(' · ');
    return `<li class="speerpunt__resultaat">
        <span class="speerpunt__soort">Resultaat</span>
        <span class="speerpunt__tekst"><button type="button" class="teamplan__name teamplan__name--resultaat" data-open="measurableResult:${esc(m.id)}">${esc(m.name)}</button>${m.doneCriterion || extra ? ` <span class="speerpunt__klaar">${esc([m.doneCriterion ? `Klaar als: ${m.doneCriterion}` : '', extra].filter(Boolean).join(' · '))}</span>` : ''}</span>
        <span class="speerpunt__meta">${H.statusPill(m.status, { compact: true, entityType: 'measurableResult' })}${D.isLate(m) ? `<strong class="teamplan__late">${H.icon('alarm-clock', { size: 14 })} Te laat</strong>` : ''}${eigenaar(m)}</span>
      </li>`;
  }

  function speerpunt(dataset, { objective, results, projects }) {
    return `<li class="speerpunt">
        <div class="speerpunt__kop">
          <button type="button" class="teamplan__name speerpunt__titel" data-open="objective:${esc(objective.id)}">${esc(objective.title)}</button>
          <span class="speerpunt__meta">${H.statusPill(objective.status, { compact: true, entityType: 'objective' })}${eigenaar(objective)}</span>
        </div>
        ${results.length ? `<ul class="speerpunt__lijst speerpunt__lijst--resultaten">${results.map((m) => resultaatRegel(dataset, m)).join('')}</ul>` : ''}
        ${projects.length ? `<ul class="speerpunt__lijst">${projects.map((p) => werkRegel(dataset, p)).join('')}</ul>` : ''}
      </li>`;
  }

  // Het jaar van het plan: het streefjaar dat het vaakst voorkomt, anders dit jaar.
  function planJaar(plan) {
    const n = {};
    plan.themes.forEach((t) => t.objectives.forEach((o) => [...o.results, ...o.projects].forEach((x) => { if (x.periodYear) n[x.periodYear] = (n[x.periodYear] || 0) + 1; })));
    const top = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
    return top || String(new Date().getFullYear());
  }

  function overzicht(plan) {
    return `<section class="teamplan__overview" aria-labelledby="tp-overzicht">
        <h3 id="tp-overzicht" class="teamplan__section-title">Speerpunten in één oogopslag</h3>
        <div class="teamplan__columns">${plan.themes.map(({ theme, objectives }) => `
          <article class="teamplan__column" style="--theme-color:${esc(D.themeColor(theme))}">
            <h4><a href="#tp-thema-${esc(theme.id)}">${esc(theme.name)}</a></h4>
            <ol>${objectives.map(({ objective }) => `<li>${esc(objective.title)}</li>`).join('')}</ol>
          </article>`).join('')}
        </div>
      </section>`;
  }

  function principes(dataset) {
    const lijst = D.getPrinciples(dataset);
    if (!lijst.length) return '';
    return `
      <section class="teamplan__principles" aria-labelledby="tp-principes">
        <h3 id="tp-principes">Principes</h3>
        <ul>${lijst.map((p) => `<li><strong>${esc(p.name)}</strong>${p.description ? ` ${esc(p.description)}` : ''}</li>`).join('')}</ul>
      </section>`;
  }

  // Kaders (idee 126): naslag, geen status; compact onderaan (advies
  // UX-designer), met een link naar de documentatie.
  function kaders(dataset) {
    const lijst = D.getFrameworks(dataset);
    if (!lijst.length) return '';
    return `
      <section class="teamplan__principles teamplan__frameworks" aria-labelledby="tp-kaders">
        <h3 id="tp-kaders">Kaders</h3>
        <ul>${lijst.map((k) => `<li><strong>${H.webLink(k.url, k.name)}</strong>${k.description ? ` ${esc(k.description)}` : ''}</li>`).join('')}</ul>
      </section>`;
  }

  function exportKnoppen() {
    return `
      <div class="teamplan__export" role="group" aria-label="Teamplan exporteren">
        <button class="btn btn--small" type="button" data-action="print-deck" title="Dia's met het teamplan; kies in het afdrukvenster Opslaan als PDF">Presentatie (PDF)</button>
        <button class="btn btn--small" type="button" data-action="download-deck-pptx" title="Dezelfde dia's als PowerPoint-bestand downloaden">PowerPoint</button>
      </div>`;
  }

  // opts.attentionOpen: Wat aandacht vraagt uitgeklapt (standaard) of niet.
  function render(dataset, opts) {
    const o = opts || {};
    const plan = D.teamPlan(dataset);
    const meta = dataset.meta || {};
    const doelen = plan.themes.reduce((n, t) => n + t.objectives.length, 0);
    const jaar = plan.count ? planJaar(plan) : '';
    const kop = `
      <header class="teamplan__head">
        <div>
          <h2 class="teamplan__title">Teamplan</h2>
          <p class="muted">${plan.count
            ? `${plan.themes.length} ${plan.themes.length === 1 ? 'thema' : "thema's"} · ${doelen} ${doelen === 1 ? 'speerpunt' : 'speerpunten'} · ${plan.count} ${plan.count === 1 ? 'onderdeel' : 'onderdelen'}${meta.lastUpdated ? ` · peildatum ${esc(H.formatDate(meta.lastUpdated))}` : ''}`
            : 'Wat het team dit jaar wil bereiken: de meetbare resultaten en projecten met het vinkje "In teamplan".'}</p>
        </div>
        ${plan.count ? exportKnoppen() : ''}
      </header>`;
    if (!plan.count) {
      return `
        <div class="timeline-wrap teamplan">
          ${kop}
          <div class="teamplan__empty">
            <p><strong>Er staat nog niets in het teamplan.</strong></p>
            <p>Open een meetbaar resultaat of project, kies <strong>Bewerken</strong> en zet het vinkje <strong>In teamplan</strong>. Kies samen, bijvoorbeeld in de kwartaalsessie: niet alles wat meetbaar is hoort erin.</p>
          </div>
        </div>`;
    }
    return `
      <div class="timeline-wrap teamplan">
        ${kop}
        ${meta.vision ? `<blockquote class="teamplan__vision"><span>Visie</span>${esc(meta.vision)}</blockquote>` : ''}
        ${ObeyaCharts.statusBar(plan.themes.flatMap((t) => t.objectives.flatMap((o) => [...o.results, ...o.projects])), dataset, { titel: `Hoe het teamplan ervoor staat · ${plan.count} meetbare resultaten en projecten`, id: 'tp-balk', filter: true, teamPlan: true })}
        ${overzicht(plan)}
        ${aandachtSectie(dataset, plan, o.attentionOpen !== false)}
        ${plan.themes.map(({ theme, objectives }) => `
        <section class="teamplan__theme" style="--theme-color:${esc(D.themeColor(theme))}" aria-labelledby="tp-thema-${esc(theme.id)}">
          <h3 id="tp-thema-${esc(theme.id)}" class="teamplan__theme-title">${H.themeSwatch(theme)} ${esc(theme.name)}</h3>
          <p class="teamplan__intro">Dit zijn de speerpunten op ${esc(theme.name)} in ${esc(jaar)}:</p>
          ${ObeyaCharts.statusBar(objectives.flatMap((o) => [...o.results, ...o.projects]), dataset, { id: `tp-balk-${esc(theme.id)}`, filter: true, teamPlan: true })}
          <ol class="speerpunten">${objectives.map((o) => speerpunt(dataset, o)).join('')}</ol>
        </section>`).join('')}
        ${principes(dataset)}
        ${kaders(dataset)}
      </div>`;
  }

  return { render };
})();
