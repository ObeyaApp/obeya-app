// js/charts.js
// Grafieken voor voortgang (ideeën 103 en 105, docs/grafieken-verkenning.md):
// kleine eigen SVG-grafieken, zonder bibliotheek, als tekst (zoals de rest
// van de app), zodat ze ook op een muurvel en in tests werken. Advies
// obeya-coach: een grafiek bepaalt nooit de status, laat de peildatum en het
// aantal metingen zien en verzint niets tussen metingen. Advies ux-designer:
// geen hover; elke grafiek heeft een tekstalternatief en een tabel, en de
// legenda bestaat uit knoppen.

const ObeyaCharts = (function () {
  'use strict';

  const H = ObeyaUI;
  const D = ObeyaData;
  const esc = (s) => H.escapeHtml(s == null ? '' : String(s));

  // Volgorde in een balk: wat klaar en op koers is links, afwijkingen
  // rechts, en wat geen oordeel heeft achteraan.
  const VOLGORDE = ['done', 'green', 'blue', 'amber', 'red', 'grey'];
  const SYMBOOL = { green: '✓', amber: '▲', red: '✖', grey: '?', blue: '▶', done: '✔' };

  function labelVoor(key, dataset) {
    return D.statusLabelFor(key === 'blue' || key === 'done' ? 'project' : 'measurableResult', key, dataset);
  }

  // Aantal items per status. items: [{ status }].
  function statusCounts(items) {
    const n = {};
    (items || []).forEach((i) => {
      const k = VOLGORDE.includes(i.status) ? i.status : 'grey';
      n[k] = (n[k] || 0) + 1;
    });
    return VOLGORDE.filter((k) => n[k]).map((k) => ({ key: k, n: n[k] }));
  }

  function zin(counts, dataset) {
    return counts.map((c) => `${c.n} ${labelVoor(c.key, dataset).toLowerCase()}`).join(', ');
  }

  // Eén gestapelde balk met een legenda van knoppen en een tabel.
  // opts: { titel, id, filter: true (legenda filtert de Lijst), teamPlan: true
  // (dan ook alleen wat in het teamplan staat) }.
  function statusBar(items, dataset, opts) {
    const o = opts || {};
    const counts = statusCounts(items);
    const totaal = counts.reduce((t, c) => t + c.n, 0);
    if (!totaal) return '';
    let x = 0;
    const stukken = counts.map((c) => {
      const w = (c.n / totaal) * 100;
      const deel = `<rect x="${x.toFixed(3)}%" y="0" width="${w.toFixed(3)}%" height="100%" class="chart__seg chart__seg--${c.key}"/>`;
      x += w;
      return deel;
    }).join('');
    const id = o.id || 'statusbalk';
    const legenda = counts.map((c) => {
      const inhoud = `<span class="chart__swatch chart__swatch--${c.key}" aria-hidden="true"></span><span class="chart__sym" aria-hidden="true">${SYMBOOL[c.key]}</span> ${esc(labelVoor(c.key, dataset))} <strong>${c.n}</strong>`;
      return o.filter
        ? `<li><button type="button" class="chart__key" data-action="chart-status" data-status="${c.key}"${o.teamPlan ? ' data-teamplan="1"' : ''} title="Toon deze in de Lijst${o.teamPlan ? ', alleen wat in het teamplan staat' : ''}">${inhoud}</button></li>`
        : `<li><span class="chart__key">${inhoud}</span></li>`;
    }).join('');
    return `
      <figure class="chart chart--bar" aria-labelledby="${id}-titel">
        ${o.titel ? `<figcaption class="chart__title" id="${id}-titel">${esc(o.titel)}</figcaption>` : ''}
        <svg class="chart__bar" role="img" aria-label="${esc(`${o.titel ? `${o.titel}: ` : ''}${zin(counts, dataset)}`)}" width="100%" height="16" preserveAspectRatio="none">
          <defs><pattern id="${id}-arcering" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="chart__hatch-bg"/><line x1="0" y1="0" x2="0" y2="6" class="chart__hatch-line"/></pattern></defs>
          ${stukken.replace('chart__seg--green"', `chart__seg--green" fill="url(#${id}-arcering)"`)}
        </svg>
        <ul class="chart__legend">${legenda}</ul>
        <details class="chart__table disclosure"><summary>Als tabel</summary>
          <table><thead><tr><th scope="col">Status</th><th scope="col">Aantal</th><th scope="col">Aandeel</th></tr></thead>
          <tbody>${counts.map((c) => `<tr><td>${SYMBOOL[c.key]} ${esc(labelVoor(c.key, dataset))}</td><td>${c.n}</td><td>${Math.round((c.n / totaal) * 100)}%</td></tr>`).join('')}</tbody></table>
        </details>
      </figure>`;
  }

  // De metingen van de stand van een meetbaar resultaat, oudste eerst, uit
  // het wijzigingslog (elke keer dat de huidige waarde veranderde) plus de
  // huidige waarde. Niets geïnterpoleerd.
  function standReeks(dataset, mr) {
    const punten = [];
    (dataset.changeLog || []).forEach((e) => (e.items || []).forEach((i) => {
      if (i.id !== mr.id || !i.fields || !('valueCurrent' in i.fields)) return;
      const na = i.fields.valueCurrent[1];
      if (typeof na !== 'number') return;
      const datum = i.fields.valueDate && i.fields.valueDate[1] ? i.fields.valueDate[1] : String(e.at || '').slice(0, 10);
      punten.push({ datum, waarde: na });
    }));
    if (typeof mr.valueCurrent === 'number') {
      const laatste = punten[punten.length - 1];
      if (!laatste || laatste.waarde !== mr.valueCurrent) punten.push({ datum: mr.valueDate || String(new Date().toISOString()).slice(0, 10), waarde: mr.valueCurrent });
    }
    // Eén punt per datum: de laatste meting van die dag telt.
    const perDag = new Map();
    punten.sort((a, b) => a.datum.localeCompare(b.datum)).forEach((p) => perDag.set(p.datum, p));
    return [...perDag.values()];
  }

  const korteDatum = (iso) => {
    const [j, m, d] = String(iso).split('-').map(Number);
    return j && m && d ? `${d} ${['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'][m - 1]}` : '';
  };
  const getal = (n) => String(Math.round(n * 100) / 100).replace('.', ',');

  // De stand door de tijd: groot getal, een lijn met punten en het doel als
  // stippellijn. In de merkkleur, nooit in een statuskleur.
  function standChart(dataset, mr) {
    if (typeof mr.valueCurrent !== 'number') return '';
    const punten = standReeks(dataset, mr);
    const doel = typeof mr.valueTarget === 'number' && mr.valueTarget > 0 ? mr.valueTarget : null;
    const kop = `<p class="chart__big"><strong>${getal(mr.valueCurrent)}</strong>${doel ? ` <span>van ${getal(doel)} · ${Math.round((mr.valueCurrent / doel) * 100)}%</span>` : ''}${mr.valueDate ? `<span class="chart__date">per ${esc(korteDatum(mr.valueDate))}</span>` : ''}</p>`;
    const tabel = `<details class="chart__table disclosure"><summary>Als tabel (${punten.length} ${punten.length === 1 ? 'meting' : 'metingen'})</summary>
      <table><thead><tr><th scope="col">Datum</th><th scope="col">Stand</th></tr></thead><tbody>${punten.map((p) => `<tr><td>${esc(p.datum)}</td><td>${getal(p.waarde)}${doel ? ` van ${getal(doel)}` : ''}</td></tr>`).join('')}</tbody></table></details>`;
    if (punten.length < 2) {
      return `<figure class="chart chart--stand">${kop}<p class="chart__note">Nog één meting; de lijn verschijnt na de volgende.</p>${tabel}</figure>`;
    }
    const W = 560;
    const HH = 140;
    const M = { l: 32, r: 12, t: 12, b: 24 };
    const t = punten.map((p) => Date.parse(p.datum));
    const t0 = Math.min(...t);
    const t1 = Math.max(...t);
    const ymax = Math.max(doel || 0, ...punten.map((p) => p.waarde)) || 1;
    const sx = (v) => M.l + (t1 === t0 ? 0 : ((v - t0) / (t1 - t0)) * (W - M.l - M.r));
    const sy = (v) => M.t + (1 - v / ymax) * (HH - M.t - M.b);
    const lijn = punten.map((p, i) => `${i ? 'L' : 'M'}${sx(t[i]).toFixed(1)},${sy(p.waarde).toFixed(1)}`).join(' ');
    const svg = `<svg class="chart__line" viewBox="0 0 ${W} ${HH}" role="img" aria-label="${esc(`Stand door de tijd: ${punten.map((p) => `${korteDatum(p.datum)} ${getal(p.waarde)}`).join(', ')}${doel ? `; doel ${getal(doel)}` : ''}`)}">
        <line x1="${M.l}" y1="${sy(0)}" x2="${W - M.r}" y2="${sy(0)}" class="chart__axis"/>
        ${doel ? `<line x1="${M.l}" y1="${sy(doel)}" x2="${W - M.r}" y2="${sy(doel)}" class="chart__target"/><text x="${W - M.r}" y="${sy(doel) - 4}" class="chart__label" text-anchor="end">doel ${getal(doel)}</text>` : ''}
        <path d="${lijn}" class="chart__path"/>
        ${punten.map((p, i) => `<circle cx="${sx(t[i]).toFixed(1)}" cy="${sy(p.waarde).toFixed(1)}" r="3.5" class="chart__dot"><title>${esc(`${korteDatum(p.datum)}: ${getal(p.waarde)}`)}</title></circle>`).join('')}
        <text x="${M.l}" y="${HH - 6}" class="chart__label">${esc(korteDatum(punten[0].datum))}</text>
        <text x="${W - M.r}" y="${HH - 6}" class="chart__label" text-anchor="end">${esc(korteDatum(punten[punten.length - 1].datum))}</text>
      </svg>`;
    return `<figure class="chart chart--stand">${kop}${svg}${tabel}</figure>`;
  }

  return { statusCounts, statusBar, standReeks, standChart, VOLGORDE };
})();
