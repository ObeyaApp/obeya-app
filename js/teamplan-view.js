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

  function aandachtSectie(dataset, plan) {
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
      <section class="modal-section teamplan__attention" aria-labelledby="tp-aandacht">
        <div class="modal-section__head"><h3 id="tp-aandacht">Wat aandacht vraagt (${regels.length})</h3></div>
        ${regels.length
          ? `<ul class="timeline-list">${regels.join('')}</ul>`
          : '<p class="muted">Niets in het teamplan staat buiten koers, op aandacht nodig of te laat, en alles heeft een eigenaar.</p>'}
        ${buiten.length ? `
        <details class="gap-group" id="tp-buiten">
          <summary>Buiten het teamplan ${buiten.length === 1 ? 'staat ook 1 item' : `staan ook ${buiten.length} items`} buiten koers</summary>
          <ul class="timeline-list">${buiten.map((b) => aandachtRegel(dataset, b, '')).join('')}</ul>
        </details>` : ''}
      </section>`;
  }

  function itemRegel(dataset, type, item) {
    const extra = [];
    if (type === 'measurableResult') {
      if (item.periodYear) extra.push(esc(D.formatPeriod(item.periodYear, item.periodQuarter)));
      const stand = D.valueText(item);
      if (stand) extra.push(`Stand: ${esc(stand)}`);
    }
    return `
      <li class="teamplan__item">
        <span class="teamplan__type">${TYPE[type]}</span>
        <div class="teamplan__main">
          <button type="button" class="teamplan__name" data-open="${type}:${esc(item.id)}">${esc(naam(item))}</button>
          ${type === 'measurableResult' && item.doneCriterion ? `<p class="teamplan__done">Klaar als: ${esc(item.doneCriterion)}</p>` : ''}
          ${extra.length ? `<p class="teamplan__extra">${extra.join(' · ')}</p>` : ''}
        </div>
        <div class="teamplan__meta">
          ${H.statusPill(item.status, { compact: true, entityType: type })}
          ${type === 'measurableResult' && D.isLate(item) ? '<strong class="teamplan__late">⏰ Te laat</strong>' : ''}
          ${eigenaar(item)}
        </div>
      </li>`;
  }

  function doelBlok(dataset, { objective, results, projects }) {
    return `
      <article class="teamplan__goal">
        <header class="teamplan__goal-head">
          <h4><button type="button" class="teamplan__name" data-open="objective:${esc(objective.id)}">${esc(objective.title)}</button></h4>
          <div class="teamplan__meta">${H.statusPill(objective.status, { compact: true, entityType: 'objective' })}${eigenaar(objective)}</div>
        </header>
        <ul class="teamplan__items">
          ${results.map((m) => itemRegel(dataset, 'measurableResult', m)).join('')}
          ${projects.map((p) => itemRegel(dataset, 'project', p)).join('')}
        </ul>
      </article>`;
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

  function exportKnoppen() {
    return `
      <div class="teamplan__export" role="group" aria-label="Teamplan exporteren">
        <button class="btn btn--small" type="button" data-action="print-deck" title="Dia's met het teamplan; kies in het afdrukvenster Opslaan als PDF">Presentatie (PDF)</button>
        <button class="btn btn--small" type="button" data-action="download-deck-pptx" title="Dezelfde dia's als PowerPoint-bestand downloaden">PowerPoint</button>
      </div>`;
  }

  function render(dataset) {
    const plan = D.teamPlan(dataset);
    const meta = dataset.meta || {};
    const doelen = plan.themes.reduce((n, t) => n + t.objectives.length, 0);
    const kop = `
      <header class="teamplan__head">
        <div>
          <h2 class="teamplan__title">Teamplan</h2>
          <p class="muted">${plan.count
            ? `${plan.themes.length} ${plan.themes.length === 1 ? 'thema' : "thema's"} · ${doelen} ${doelen === 1 ? 'doel' : 'doelen'} · ${plan.count} meetbare resultaten en projecten${meta.lastUpdated ? ` · peildatum ${esc(H.formatDate(meta.lastUpdated))}` : ''}`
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
        ${aandachtSectie(dataset, plan)}
        ${principes(dataset)}
        ${plan.themes.map(({ theme, objectives }) => `
        <section class="teamplan__theme" aria-labelledby="tp-thema-${esc(theme.id)}">
          <h3 id="tp-thema-${esc(theme.id)}" class="teamplan__theme-title">${H.themeSwatch(theme)} ${esc(theme.name)}</h3>
          ${ObeyaCharts.statusBar(objectives.flatMap((o) => [...o.results, ...o.projects]), dataset, { id: `tp-balk-${esc(theme.id)}`, filter: true, teamPlan: true })}
          ${objectives.map((o) => doelBlok(dataset, o)).join('')}
        </section>`).join('')}
      </div>`;
  }

  return { render };
})();
