// js/feedback-view.js
// De feedbackknop in de bovenbalk en het venster om feedback te geven
// (idee 100). Ontwerp UX-designer, 1 december 2026: eerst het tekstvak, eronder
// wat erop lijkt, de meegestuurde plek ingeklapt, en zonder teamverbinding
// hetzelfde formulier dat een vooraf ingevuld issue op GitHub opent.

const ObeyaFeedbackView = (function () {
  'use strict';

  const H = ObeyaUI;
  const F = ObeyaFeedback;
  const esc = (s) => H.escapeHtml(s == null ? '' : String(s));

  const ICON = H.icon('message-circle');

  function button() {
    return `<button class="topbar-btn topbar-btn--feedback topbar-btn--wide" data-action="open-feedback" title="Feedback of een idee over de app" aria-label="Feedback geven">${ICON}<span>Feedback</span></button>`;
  }

  function tabNaam(view) {
    const t = H.TABS.find(([id]) => id === view);
    return t ? t[1] : view === 'help' ? 'Hulp' : '';
  }

  // Eén melding: de titel om open te klappen, met de tekst en wie, waar en
  // wanneer. Lezen kan zo in de app; GitHub is alleen een extra link.
  function melding(i) {
    const meta = [tabNaam(i.view), i.createdAt, i.author ? `door ${i.author}` : '', i.comments ? `${i.comments} reactie${i.comments === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ');
    return `<li><details class="feedback-item"><summary>${esc(i.title)}</summary>
      ${i.text ? `<p class="feedback-item__text">${esc(i.text)}</p>` : ''}
      <p class="feedback-item__meta">${esc(meta)}${i.url ? ` · <a href="${esc(i.url)}" target="_blank" rel="noopener">op GitHub</a>` : ''}</p>
    </details></li>`;
  }

  function allList(items) {
    const lijst = (items || []).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.number - a.number);
    if (!lijst.length) return '<p class="muted">Nog geen feedback ingediend.</p>';
    return `<ul class="feedback-similar__list">${lijst.map(melding).join('')}</ul>`;
  }

  // De vergelijkbare feedback onder het tekstvak.
  function similarList(items, tekst, view) {
    const lijst = F.similar(items, tekst, view, 5);
    const kop = String(tekst || '').trim().length >= 3
      ? (lijst.length ? `Lijkt op bestaande feedback (${lijst.length})` : 'Geen vergelijkbare feedback gevonden')
      : (lijst.length ? `Al ingediend bij dit tabblad (${lijst.length})` : '');
    if (!kop) return '';
    if (!lijst.length) return `<p class="feedback-similar__none">${esc(kop)}</p>`;
    // Treffers springen eruit: een gekleurd blok met kaartjes, en één zin wat
    // je ermee doet (UX: dubbel indienen voorkomen waar je typt).
    return `<div class="feedback-match">
      <p class="feedback-match__head"><span aria-hidden="true">💡</span> ${esc(kop)}</p>
      <p class="feedback-match__hint">Staat jouw punt erbij? Dan hoef je het niet opnieuw in te dienen. Klik een melding open om hem te lezen.</p>
      <ul class="feedback-match__list">${lijst.map(melding).join('')}</ul>
    </div>`;
  }

  function contextSamenvatting(ctx) {
    return [ctx.viewLabel, ctx.detail, ctx.width ? `${ctx.width} px` : '', ctx.version ? `v${ctx.version}` : ''].filter(Boolean).join(', ');
  }

  // ctx: { soort, text, withItemName, error, sent, context, configured, repoUrl, allUrl }
  function viewForm(ctx, state) {
    const c = ctx.context || {};
    const fb = state || { items: [], loading: false, error: null, sending: false };
    if (ctx.sent) {
      return `
        <button class="icon-btn modal__close" data-action="close-modal" aria-label="Sluiten">${H.icon('x')}</button>
        <h2 class="modal__title" id="feedback-title">Bedankt</h2>
        <p role="status">Je feedback is verstuurd${ctx.sent.number ? ` als #${esc(ctx.sent.number)}` : ''}. ${ctx.sent.url ? `<a href="${esc(ctx.sent.url)}" target="_blank" rel="noopener">Bekijk hem op GitHub</a>.` : ''}</p>
        ${ctx.sent.labelsMissing ? '<p class="callout">Het issue is gemaakt, maar zonder labels: je token mag geen labels zetten. Vraag de beheerder om het label "feedback" toe te voegen.</p>' : ''}
        <div class="modal-actions"><span></span><div class="modal-actions__right"><button class="btn btn--primary" type="button" data-action="close-modal">Sluiten</button></div></div>`;
    }
    // Zonder bord is er geen plek voor feedback: die gaat naar het data-repo
    // van het bord, en de app kent er geen vast adres meer (idee 113).
    if (!ctx.configured && !ctx.repoUrl) {
      return `
      <button class="icon-btn modal__close" data-action="close-modal" aria-label="Sluiten">${H.icon('x')}</button>
      <h2 class="modal__title" id="feedback-title">Feedback</h2>
      <p class="modal__description">Feedback komt bij het bord van je team terecht, als issue in het data-repo op GitHub. Deze browser is nog niet met een bord verbonden.</p>
      <p class="callout">Open de link naar het bord die je van de beheerder kreeg, of kies <button type="button" class="doc-link" data-action="open-settings" data-section="team">Verbinden met team</button>. Daarna kun je hier feedback geven.</p>
      <div class="modal-actions"><span></span><div class="modal-actions__right"><button class="btn btn--primary" type="button" data-action="close-modal">Sluiten</button></div></div>`;
    }
    const regels = F.contextRegels({ ...c, withItemName: !!ctx.withItemName });
    return `
      <button class="icon-btn modal__close" data-action="close-modal" aria-label="Sluiten">${H.icon('x')}</button>
      <h2 class="modal__title" id="feedback-title">Feedback</h2>
      <p class="modal__description">Zie je iets dat beter kan, of heb je een idee? Schrijf het op; de app zet erbij waar je was.</p>
      ${ctx.configured ? '' : '<p class="callout">Je bent niet verbonden met het team. Je feedback gaat via GitHub: Versturen opent daar een ingevuld issue. Bestaande feedback zie je dan niet hier.</p>'}
      <form class="feedback-form" data-action="feedback-form" novalidate>
        <fieldset class="feedback-form__kind">
          <legend>Soort</legend>
          ${F.SOORTEN.map(([k, l]) => `<label><input type="radio" name="feedback-kind" value="${k}" ${(ctx.soort || 'opmerking') === k ? 'checked' : ''}> ${esc(l)}</label>`).join('')}
        </fieldset>
        <div class="field">
          <label for="f-feedback-text">Wat wil je kwijt?</label>
          <textarea id="f-feedback-text" rows="5" maxlength="${F.MAX_TEKST}" aria-describedby="f-feedback-error">${esc(ctx.text || '')}</textarea>
        </div>
        <p class="error-text" id="f-feedback-error" role="alert">${esc(ctx.error || '')}</p>
        ${ctx.configured ? `<div class="feedback-similar" id="feedback-similar" aria-live="polite">${fb.loading ? '<p class="muted">Bestaande feedback ophalen…</p>' : similarList(fb.items, ctx.text, c.view)}</div>` : ''}
        <details class="feedback-context disclosure" id="feedback-context">
          <summary>Wat de app meestuurt: ${esc(contextSamenvatting(c))}</summary>
          <ul>${regels.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
          ${c.item && c.item.name ? `<label class="field-checkbox"><input type="checkbox" id="f-feedback-itemname" ${ctx.withItemName ? 'checked' : ''}> Ook de naam van het laatst geopende item meesturen</label>` : ''}
        </details>
        ${ctx.configured ? `<details class="feedback-all disclosure" id="feedback-all">
          <summary>Alle feedback (${fb.items.length})</summary>
          ${fb.error ? `<p class="muted">Ophalen lukte niet: ${esc(H.gitErrorMessage(fb.error))} Versturen kan wel.</p>` : allList(fb.items)}
          ${ctx.allUrl ? `<p class="feedback-item__meta"><a href="${esc(ctx.allUrl)}" target="_blank" rel="noopener">Alles op GitHub</a></p>` : ''}
        </details>` : ''}
        <div class="modal-actions">
          <span></span>
          <div class="modal-actions__right">
            <button class="btn btn--ghost" type="button" data-action="close-modal">Annuleren</button>
            <button class="btn btn--primary" type="submit" ${fb.sending ? 'disabled' : ''}>${fb.sending ? 'Bezig…' : ctx.configured ? 'Versturen' : 'Verder op GitHub'}</button>
          </div>
        </div>
      </form>`;
  }

  return { button, viewForm, similarList, allList };
})();
