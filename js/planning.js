// js/planning.js
// De planning per kwartaal (idee 130): een Gantt-chart als modus van het
// tabblad Tijdlijn. Kwartalen als kolommen, per thema en doel een balk voor
// elk meetbaar resultaat en project, acties als stip op hun datum. Wat nog
// geen kwartaal heeft, staat in een regel "Nog niet gepland"; wat te laat is,
// zegt dat met tekst. Stap 1: alleen tonen, nog niet slepen.
//
// Puur: geeft HTML terug. Een balk opent het detailscherm (data-open).

const ObeyaPlanning = (function () {
  'use strict';
  const H = ObeyaUI;

  // Hoeveel kwartalen er hooguit in beeld staan; wat daarbuiten valt, krijgt
  // een pijl aan de kant waar het doorloopt.
  const MAX_KWARTALEN = 16;
  // Na het huidige kwartaal altijd nog zoveel kwartalen vooruit.
  const VOORUIT = 3;
  // De dataset van de laatste render, voor eigen statuslabels.
  let actief = null;
  // Mag er gesleept worden (stap 3)? Niet in de kamermodus.
  let bewerkbaar = false;

  // Een kwartaal als één getal, zodat rekenen en vergelijken eenvoudig is.
  const idx = (jaar, kwartaal) => jaar * 4 + (kwartaal - 1);
  const jaarVan = (i) => Math.floor(i / 4);
  const kwartaalVan = (i) => (i % 4) + 1;

  function vandaagIdx(today) {
    return idx(today.getFullYear(), Math.floor(today.getMonth() / 3) + 1);
  }

  // Hoe ver vandaag in het huidige kwartaal is (0 tot 1), voor de lijn.
  function deelVanKwartaal(datum) {
    const begin = new Date(datum.getFullYear(), Math.floor(datum.getMonth() / 3) * 3, 1);
    const eind = new Date(begin.getFullYear(), begin.getMonth() + 3, 1);
    return (datum - begin) / (eind - begin);
  }

  // Het bereik van een resultaat of project als balk: het eind is het
  // streefkwartaal. Zonder kwartaal (alleen een jaar) loopt de balk het hele
  // jaar. Zonder jaar: niet gepland (null).
  // Met een beginkwartaal (stap 2) loopt de balk van begin tot eind; de regels
  // staan in de datalaag (ObeyaData.planRange).
  function bereik(item) {
    const r = ObeyaData.planRange(item);
    return r ? { start: r.start, eind: r.end } : null;
  }

  // Het oorspronkelijke streefkwartaal van een verschoven item, als getal.
  function oorspronkelijk(item) {
    const m = /^(\d{4})(?:-Q([1-4]))?$/.exec(String((item && item.shiftedFrom) || ''));
    return m ? idx(Number(m[1]), m[2] ? Number(m[2]) : 4) : null;
  }

  // "Verschoven van …" bij de naam: uitstel verdwijnt niet stil.
  function verschovenLabel(item) {
    const t = ObeyaData.shiftText(item);
    // Kort in de smalle namenkolom; voluit als tooltip en voor de schermlezer.
    return t ? `<span class="shift-badge" title="${H.escapeHtml(t)}">${H.icon('refresh-cw', { size: 14 })} <span aria-hidden="true">${H.escapeHtml(t.replace(/^Verschoven van /, 'van '))}</span><span class="sr-only">${H.escapeHtml(t)}</span></span>` : '';
  }

  // Een stippelrand op het oorspronkelijke kwartaal (advies Obeya-coach):
  // het verschil tussen plan en nu in één oogopslag.
  function spook(item, k) {
    const q = oorspronkelijk(item);
    if (q === null || q < k.lo || q > k.hi) return '';
    return `<span class="gantt-ghost" style="grid-column: ${q - k.lo + 2} / ${q - k.lo + 3}" aria-hidden="true" title="Oorspronkelijk streefkwartaal"></span>`;
  }

  function actieDatum(actie) {
    if (!actie || !actie.dueDate || !/^\d{4}-\d{2}-\d{2}/.test(actie.dueDate)) return null;
    const d = new Date(`${actie.dueDate.slice(0, 10)}T12:00:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // Klaar: "done", en bij een project en een actie ook "green" (daar heet
  // groen Klaar, niet Op koers). Wat klaar is, is nooit te laat.
  function klaar(type, status) {
    return status === 'done' || (type !== 'measurableResult' && status === 'green');
  }

  function itemTeLaat(type, item, today) {
    return !klaar(type, item.status) && ObeyaData.isLate(item, today);
  }

  function actieTeLaat(actie, today) {
    const d = actieDatum(actie);
    if (!d || klaar('action', actie.status)) return false;
    const vandaag = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    return d < vandaag;
  }

  // Wat er per doel in beeld komt, met de filters van de filterbalk (behalve
  // de periode: de planning ís de tijd).
  function verzamel(dataset, filters, objectiveId) {
    const F = ObeyaBoard.passesFilters;
    const f = { ...filters, year: null, quarter: null };
    const themas = [];
    H.visibleThemes(dataset, f).forEach((theme) => {
      const doelen = [];
      theme.objectives.forEach((objective) => {
        if (objectiveId && objective.id !== objectiveId) return;
        if (!H.objectivePassesFilters(objective, f)) return;
        const mrs = objective.measurableResults.filter((m) => F.measurableResult(theme, objective, m, f));
        const projecten = objective.projects.map((p) => ({
          project: p,
          zichtbaar: F.project(p, theme, objective, f),
          acties: (p.actions || []).filter((a) => F.action(a, theme, objective, p, f)),
        })).filter((x) => x.zichtbaar || x.acties.length);
        const losseActies = (objective.actions || []).filter((a) => F.action(a, theme, objective, null, f));
        if (!mrs.length && !projecten.length && !losseActies.length) return;
        doelen.push({ objective, mrs, projecten, losseActies });
      });
      if (doelen.length) themas.push({ theme, doelen });
    });
    return themas;
  }

  // Welke kwartalen in beeld komen: van het vroegste tot het laatste item,
  // altijd met het huidige kwartaal en een paar kwartalen vooruit.
  function kolommen(themas, nu) {
    let lo = nu;
    let hi = nu + VOORUIT;
    const neem = (i) => { lo = Math.min(lo, i); hi = Math.max(hi, i); };
    themas.forEach(({ doelen }) => doelen.forEach((d) => {
      [...d.mrs, ...d.projecten.filter((x) => x.zichtbaar).map((x) => x.project)].forEach((item) => {
        const b = bereik(item);
        if (b) { neem(b.start); neem(b.eind); }
      });
      [...d.losseActies, ...d.projecten.flatMap((x) => x.acties)].forEach((a) => {
        const dt = actieDatum(a);
        if (dt) neem(vandaagIdx(dt));
      });
    }));
    // Te veel kwartalen: houd het heden in beeld en knip aan de verre kant.
    if (hi - lo + 1 > MAX_KWARTALEN) {
      const begin = Math.max(lo, Math.min(nu - 4, hi - MAX_KWARTALEN + 1));
      lo = begin;
      hi = begin + MAX_KWARTALEN - 1;
    }
    return { lo, hi, aantal: hi - lo + 1 };
  }

  function kwartaalNaam(i) {
    return `${jaarVan(i)} Q${kwartaalVan(i)}`;
  }

  function soortLabel(type) {
    return type === 'measurableResult' ? 'Meetbaar resultaat' : type === 'project' ? 'Project' : 'Actie';
  }

  // "Te laat" bij de naam, met een wekker en het woord: niet alleen kleur.
  function teLaatLabel(type, item, today) {
    return itemTeLaat(type, item, today) ? `<span class="late-badge" title="Het streefkwartaal is voorbij en het is nog niet klaar">${H.icon('alarm-clock', { size: 14 })} Te laat</span>` : '';
  }

  // Een balk: de status als tekst, en de naam als hij over meer kwartalen
  // loopt. De soort, de naam en "Te laat" staan links in de rij.
  function balk(type, item, k, today) {
    const b = bereik(item);
    if (!b || b.eind < k.lo || b.start > k.hi) return '';
    const van = Math.max(b.start, k.lo);
    const tot = Math.min(b.eind, k.hi);
    const knipBegin = b.start < k.lo;
    const knipEind = b.eind > k.hi;
    const teLaat = itemTeLaat(type, item, today);
    const naam = item.name;
    const periode = b.start === b.eind ? kwartaalNaam(b.eind) : `${kwartaalNaam(b.start)} tot en met ${kwartaalNaam(b.eind)}`;
    const status = ObeyaData.statusLabelFor(type, item.status, actief);
    const label = `${soortLabel(type)} ${naam}, ${periode}, ${status}${teLaat ? ', te laat' : ''}${ObeyaData.shiftText(item) ? `, ${ObeyaData.shiftText(item).toLowerCase()}` : ''}${item.owner ? `, eigenaar ${item.owner}` : ''}`;
    const kolom = `grid-column: ${van - k.lo + 2} / ${tot - k.lo + 3}`;
    const sleutel = `${type}:${H.escapeHtml(item.id)}`;
    // Slepen (stap 3): de balk verplaatst, de grepen ernaast rekken op. De
    // grepen zijn eigen knoppen naast de balk, geen knop in een knop.
    const greep = (kant, wat) => `<button type="button" class="gantt-grip gantt-grip--${kant}" style="${kolom}" data-plan="${sleutel}" data-edge="${kant}" aria-label="${wat} van ${H.escapeHtml(naam)}: ${kwartaalNaam(kant === 'start' ? b.start : b.eind)}. Pijl links of rechts om te verschuiven." title="${wat} verslepen"></button>`;
    const sleep = bewerkbaar ? ` data-plan="${sleutel}" data-start="${b.start}" data-end="${b.eind}" aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight"` : '';
    return `${bewerkbaar && !knipBegin ? greep('start', 'Begin') : ''}${bewerkbaar && !knipEind ? greep('end', 'Eind') : ''}<button type="button" class="gantt-bar gantt-bar--${type}${teLaat ? ' gantt-bar--late' : ''}${knipBegin ? ' gantt-bar--clip-start' : ''}${knipEind ? ' gantt-bar--clip-end' : ''}"
        style="${kolom}" data-open="${sleutel}"${sleep} aria-label="${H.escapeHtml(label)}${bewerkbaar ? '. Alt en pijl links of rechts om een kwartaal te verschuiven.' : ''}" title="${H.escapeHtml(label)}">
        ${knipBegin ? '<span class="gantt-bar__clip" aria-hidden="true">◀</span>' : ''}
        ${tot > van ? `<span class="gantt-bar__name">${H.escapeHtml(naam)}</span>` : ''}
        ${H.statusPill(item.status, { compact: true, entityType: type })}
        ${knipEind ? '<span class="gantt-bar__clip" aria-hidden="true">▶</span>' : ''}
      </button>`;
  }

  // Een actie als stip op haar datum, binnen de rij van haar project of de
  // rij met losse acties. Buiten het bereik: niet getekend.
  function stip(actie, k, today) {
    const d = actieDatum(actie);
    if (!d) return '';
    const q = vandaagIdx(d);
    if (q < k.lo || q > k.hi) return '';
    const pos = q - k.lo + deelVanKwartaal(d);
    const teLaat = actieTeLaat(actie, today);
    const status = ObeyaData.statusLabelFor('action', actie.status, actief);
    const label = `Actie ${actie.title}, ${H.formatDate(actie.dueDate)}, ${status}${teLaat ? ', te laat' : ''}${actie.owner ? `, eigenaar ${actie.owner}` : ''}`;
    return `<button type="button" class="gantt-dot gantt-dot--${H.escapeHtml(actie.status || 'grey')}${teLaat ? ' gantt-dot--late' : ''}" style="--pos: ${pos.toFixed(3)}"
        data-open="action:${H.escapeHtml(actie.id)}"${bewerkbaar ? ` data-plan="action:${H.escapeHtml(actie.id)}" aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight"` : ''} aria-label="${H.escapeHtml(label)}${bewerkbaar ? '. Alt en pijl links of rechts om een kwartaal te verschuiven.' : ''}" title="${H.escapeHtml(label)}">${teLaat ? H.icon('alarm-clock', { size: 12 }) : ''}</button>`;
  }

  function rij(label, inhoud, extraClass) {
    return `<div class="gantt-row${extraClass ? ` ${extraClass}` : ''}" role="listitem">
        <div class="gantt-row__label">${label}</div>
        ${inhoud}
      </div>`;
  }

  function doelBlok(theme, d, k, today, gefocust) {
    const { objective } = d;
    const regels = [];
    const nietGepland = [];
    d.mrs.forEach((m) => {
      if (bereik(m)) regels.push(rij(`${H.entityTypeBadge('measurableResult')} <span title="${H.escapeHtml(m.name)}">${H.escapeHtml(m.name)}</span>${teLaatLabel('measurableResult', m, today)}${verschovenLabel(m)}`, spook(m, k) + balk('measurableResult', m, k, today)));
      else nietGepland.push(['measurableResult', m, m.name]);
    });
    d.projecten.forEach(({ project, zichtbaar, acties }) => {
      const stippen = `<div class="gantt-dots">${acties.map((a) => stip(a, k, today)).join('')}</div>`;
      if (zichtbaar && bereik(project)) {
        regels.push(rij(`${H.entityTypeBadge('project')} <span title="${H.escapeHtml(project.name)}">${H.escapeHtml(project.name)}</span>${teLaatLabel('project', project, today)}${verschovenLabel(project)}`,
          spook(project, k) + balk('project', project, k, today) + stippen, acties.length ? 'gantt-row--with-dots' : ''));
      } else {
        if (zichtbaar) nietGepland.push(['project', project, project.name]);
        if (acties.length) regels.push(rij(`${H.entityTypeBadge('project')} <span>${H.escapeHtml(project.name)}</span> <span class="muted">· acties</span>`, stippen, 'gantt-row--actions'));
      }
    });
    if (d.losseActies.length) {
      regels.push(rij(`<span class="muted">Acties zonder project</span>`, `<div class="gantt-dots">${d.losseActies.map((a) => stip(a, k, today)).join('')}</div>`, 'gantt-row--actions'));
    }
    const zonderDatum = [...d.losseActies, ...d.projecten.flatMap((x) => x.acties)].filter((a) => !actieDatum(a));
    zonderDatum.forEach((a) => nietGepland.push(['action', a, a.title]));
    if (nietGepland.length) {
      regels.push(rij('<strong>Nog niet gepland</strong>',
        `<div class="gantt-unplanned">${nietGepland.map(([type, item, naam]) => `<button type="button" class="gantt-chip" data-open="${type}:${H.escapeHtml(item.id)}">${H.entityTypeBadge(type)} ${H.escapeHtml(naam)} <span class="muted">· ${item.owner ? H.escapeHtml(item.owner) : 'nog geen eigenaar'}</span></button>`).join('')}</div>`,
        'gantt-row--unplanned'));
    }
    const focusKnop = gefocust
      ? ''
      : `<button type="button" class="link-btn gantt-objective__focus" data-action="planning-focus" data-id="${H.escapeHtml(objective.id)}" aria-label="Alleen doel ${H.escapeHtml(objective.title)} tonen">Alleen dit doel</button>`;
    return `<section class="gantt-objective" aria-label="Doel ${H.escapeHtml(objective.title)}">
        <div class="gantt-objective__head">
          <button type="button" class="gantt-objective__title" data-open="objective:${H.escapeHtml(objective.id)}">${H.escapeHtml(objective.title)}</button>
          ${H.statusPill(objective.status, { compact: true, entityType: 'objective' })}
          ${focusKnop}
        </div>
        <div class="gantt-rows" role="list">${regels.join('')}</div>
      </section>`;
  }

  function kop(k, nu) {
    const cellen = [];
    for (let i = k.lo; i <= k.hi; i++) {
      const isNu = i === nu;
      cellen.push(`<div class="gantt-head__q${isNu ? ' gantt-head__q--now' : ''}${kwartaalVan(i) === 1 ? ' gantt-head__q--year' : ''}">${kwartaalNaam(i)}${isNu ? ' <span class="gantt-now-label">nu</span>' : ''}</div>`);
    }
    return `<div class="gantt-head" aria-hidden="true"><div class="gantt-head__label">Doel en werk</div>${cellen.join('')}</div>`;
  }

  // Alles wat in beeld komt op een rij, met het kwartaal waarin het af moet
  // (resultaat, project) of valt (actie), of null als het niet gepland is.
  // Voor de samenvatting bovenaan en de lijst op de telefoon.
  function overzicht(themas, k, today) {
    const items = [];
    themas.forEach(({ doelen }) => doelen.forEach((d) => {
      const doel = d.objective.title;
      [...d.mrs.map((m) => ['measurableResult', m]), ...d.projecten.filter((x) => x.zichtbaar).map((x) => ['project', x.project])].forEach(([type, item]) => {
        const b = bereik(item);
        items.push({ type, item, naam: item.name, doel, q: b ? b.eind : null, buiten: !!b && (b.eind < k.lo || b.start > k.hi), teLaat: itemTeLaat(type, item, today) });
      });
      [...d.projecten.flatMap((x) => x.acties), ...d.losseActies].forEach((a) => {
        const dt = actieDatum(a);
        const q = dt ? vandaagIdx(dt) : null;
        items.push({ type: 'action', item: a, naam: a.title, doel, q, buiten: q !== null && (q < k.lo || q > k.hi), teLaat: actieTeLaat(a, today) });
      });
    }));
    return items;
  }

  // Bovenaan, zodat het overleg bij de afwijkingen begint (advies Obeya-coach):
  // hoe actueel het bord is, wat te laat is, wat nog niet gepland is, en wat
  // buiten beeld valt.
  function samenvatting(dataset, items) {
    const teLaat = items.filter((i) => i.teLaat).length;
    const nietGepland = items.filter((i) => i.q === null).length;
    const buiten = items.filter((i) => i.buiten).length;
    const peil = dataset.meta && dataset.meta.lastUpdated ? `Peildatum ${H.escapeHtml(H.formatDate(dataset.meta.lastUpdated))}` : '';
    const delen = [
      peil,
      teLaat ? `<strong class="gantt-summary__late">${H.icon('alarm-clock', { size: 14 })} ${teLaat} te laat</strong>` : '0 te laat',
      `${nietGepland} nog niet gepland`,
      buiten ? `${buiten} buiten beeld (te ver terug of vooruit)` : '',
    ].filter(Boolean);
    return `<p class="gantt-summary">${delen.map((d) => `<span>${d}</span>`).join('')}</p>`;
  }

  // Op de telefoon (advies UX-designer): geen chart maar een lijst per
  // kwartaal, met eerst wat nog niet gepland is.
  function lijst(items, nu) {
    const groepen = new Map();
    items.forEach((i) => {
      const sleutel = i.q === null ? 'geen' : i.q;
      if (!groepen.has(sleutel)) groepen.set(sleutel, []);
      groepen.get(sleutel).push(i);
    });
    const volgorde = [...groepen.keys()].sort((a, b) => (a === 'geen' ? -1 : b === 'geen' ? 1 : a - b));
    return `<div class="gantt-list">${volgorde.map((q) => `
        <h3 class="gantt-list__q">${q === 'geen' ? 'Nog niet gepland' : `${kwartaalNaam(q)}${q === nu ? ' <span class="gantt-now-label">nu</span>' : ''}`}</h3>
        <ul class="gantt-list__items">${groepen.get(q).map((i) => `<li><button type="button" class="gantt-list__item" data-open="${i.type}:${H.escapeHtml(i.item.id)}">
          ${H.entityTypeBadge(i.type)} <span class="gantt-list__name">${H.escapeHtml(i.naam)}</span>
          ${H.statusPill(i.item.status, { compact: true, entityType: i.type })}
          ${i.teLaat ? `<span class="late-badge">${H.icon('alarm-clock', { size: 14 })} Te laat</span>` : ''}
          <span class="muted gantt-list__doel">${H.escapeHtml(i.doel)}${i.item.owner ? ` · ${H.escapeHtml(i.item.owner)}` : ''}</span>
        </button></li>`).join('')}</ul>`).join('')}</div>`;
  }

  // Waar een balk na slepen staat (stap 3): 'move' schuift begin en eind
  // samen, 'start' en 'end' rekken één kant op, met minstens één kwartaal.
  function dragRange(r, mode, delta) {
    if (mode === 'move') return { start: r.start + delta, end: r.end + delta };
    if (mode === 'start') return { start: Math.min(r.start + delta, r.end), end: r.end };
    return { start: r.start, end: Math.max(r.end + delta, r.start) };
  }

  // opts: { objectiveId: het doel waarop is ingezoomd, today: Date (tests),
  //         editable: slepen aan (niet in de kamermodus), notice: melding
  //         voor de schermlezer na slepen,
  //         toggle: HTML van de omschakelaar van de Tijdlijn }.
  function render(dataset, filters, opts) {
    const o = opts || {};
    actief = dataset;
    bewerkbaar = !!o.editable;
    const today = o.today || new Date();
    const nu = vandaagIdx(today);
    const doel = o.objectiveId ? ObeyaData.findObjective(dataset, o.objectiveId) : null;
    const themas = verzamel(dataset, filters, doel ? doel.id : null);
    const k = kolommen(themas, nu);
    const focusRegel = doel
      ? `<div class="filter-active gantt-focus" role="group" aria-label="Ingezoomd op een doel"><span class="filter-active__chip">Doel: ${H.escapeHtml(doel.title)}<button class="filter-active__remove" data-action="planning-focus" data-id="" aria-label="Weer alle doelen tonen" title="Alle doelen">${H.icon('x', { size: 14 })}</button></span></div>`
      : '';
    const inhoud = themas.length
      ? themas.map(({ theme, doelen }) => `
          <section class="gantt-theme" aria-label="Thema ${H.escapeHtml(theme.name)}">
            <h3 class="gantt-theme__title">${H.themeSwatch(theme)} ${H.escapeHtml(theme.name)}</h3>
            ${doelen.map((d) => doelBlok(theme, d, k, today, !!doel)).join('')}
          </section>`).join('')
      : '<div class="empty-state">Geen resultaten, projecten of acties zichtbaar met de huidige filters.</div>';
    const nuLinks = nu - k.lo + deelVanKwartaal(today);
    const items = overzicht(themas, k, today);
    return `
      <div class="timeline-wrap planning-wrap">
        ${o.toggle || ''}
        <p class="matrix-intro">De planning per kwartaal: elk meetbaar resultaat en project als balk tot zijn streefkwartaal, acties als stip op hun datum. De lijn is vandaag. Klik op een balk om het item te openen.${bewerkbaar ? ' Sleep een balk of de randen om te verplannen (Escape breekt af); met het toetsenbord Alt+pijl op een balk, of pijl op een rand.' : ''}</p>
        ${focusRegel}
        ${themas.length ? samenvatting(dataset, items) : ''}
        ${themas.length ? lijst(items, nu) : ''}
        <p class="sr-only" id="planning-notice" aria-live="polite">${H.escapeHtml(o.notice || '')}</p>
        <div class="gantt${bewerkbaar ? ' gantt--editable' : ''}" data-gantt-lo="${k.lo}" style="--gantt-cols: ${k.aantal}; --gantt-now: ${nuLinks.toFixed(3)}; --gantt-now-q: ${nu - k.lo}" role="region" aria-label="Planning per kwartaal, ${kwartaalNaam(k.lo)} tot en met ${kwartaalNaam(k.hi)}" tabindex="0">
          <div class="gantt__inner">
            ${kop(k, nu)}
            <div class="gantt-body">
              <div class="gantt-body__nowcol" aria-hidden="true"></div>
              <div class="gantt-body__today" aria-hidden="true"></div>
              ${inhoud}
            </div>
          </div>
        </div>
      </div>`;
  }

  return { render, dragRange, kwartaalNaam, bereik, kolommen: (themas, nu) => kolommen(themas, nu), idx };
})();
