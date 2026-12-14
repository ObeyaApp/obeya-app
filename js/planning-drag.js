// js/planning-drag.js
// Slepen in de planning (idee 130, stap 3): een balk verplaatsen, een greep
// oprekken, een actie (stip) verplaatsen. Per kwartaal, met de muis, een pen
// of een vinger (pointer-events), en met het toetsenbord: Alt+pijl op een
// balk of stip, pijl op een greep. Geen bibliotheek: alles springt per
// kwartaal, dus de rekensom is klein (zie ObeyaPlanning.dragRange).
//
// Dit bestand doet alleen de interactie: wat er daarna gebeurt (de vraag
// naar een reden, opslaan, Te bevestigen) zit in de commit van app.js.

const ObeyaPlanningDrag = (function () {
  'use strict';

  const DREMPEL = 5; // pixels voordat een klik een sleep wordt

  let sleep = null;
  let klikNegeren = false;

  function kolomBreedte(gantt) {
    const cel = gantt.querySelector('.gantt-head__q');
    return cel ? cel.getBoundingClientRect().width : 160;
  }

  // De elementen die bij één balk horen (balk en grepen), om ze tijdens het
  // slepen mee te laten bewegen.
  function delen(rij, plan) {
    return Array.from(rij.querySelectorAll(`[data-plan="${CSS.escape(plan)}"]`)).filter((el) => !el.classList.contains('gantt-dot'));
  }

  function begin(e, opts) {
    if (e.button !== 0 || !opts.enabled()) return;
    const el = e.target.closest('.gantt--editable [data-plan]');
    if (!el) return;
    const gantt = el.closest('.gantt');
    const isStip = el.classList.contains('gantt-dot');
    const rij = el.closest('.gantt-row');
    const balk = isStip ? null : rij.querySelector(`.gantt-bar[data-plan="${CSS.escape(el.dataset.plan)}"]`);
    if (!isStip && !balk) return;
    sleep = {
      el,
      plan: el.dataset.plan,
      mode: isStip ? 'dot' : (el.dataset.edge || 'move'),
      x0: e.clientX,
      breedte: kolomBreedte(gantt),
      lo: Number(gantt.dataset.ganttLo),
      bereik: balk ? { start: Number(balk.dataset.start), end: Number(balk.dataset.end) } : null,
      pos: isStip ? parseFloat(el.style.getPropertyValue('--pos')) : 0,
      delen: isStip ? [el] : delen(rij, el.dataset.plan),
      balk,
      delta: 0,
      bezig: false,
    };
  }

  function beweeg(e) {
    if (!sleep) return;
    const dx = e.clientX - sleep.x0;
    if (!sleep.bezig && Math.abs(dx) < DREMPEL) return;
    if (!sleep.bezig) {
      sleep.bezig = true;
      try { sleep.el.setPointerCapture(e.pointerId); } catch (err) { /* niet erg */ }
      document.body.classList.add('gantt-dragging');
    }
    e.preventDefault();
    sleep.delta = Math.round(dx / sleep.breedte);
    if (sleep.mode === 'dot') {
      sleep.el.style.setProperty('--pos', String(sleep.pos + sleep.delta));
      sleep.el.dataset.preview = sleep.delta ? `${sleep.delta > 0 ? '+' : ''}${sleep.delta} kw.` : '';
      return;
    }
    const r = ObeyaPlanning.dragRange(sleep.bereik, sleep.mode, sleep.delta);
    const kolom = `${r.start - sleep.lo + 2} / ${r.end - sleep.lo + 3}`;
    sleep.delen.forEach((d) => { d.style.gridColumn = kolom; });
    sleep.balk.classList.add('gantt-bar--dragging');
    sleep.balk.dataset.preview = r.start === r.end
      ? ObeyaPlanning.kwartaalNaam(r.end)
      : `${ObeyaPlanning.kwartaalNaam(r.start)} – ${ObeyaPlanning.kwartaalNaam(r.end)}`;
  }

  function einde(e, opts) {
    if (!sleep) return;
    const s = sleep;
    sleep = null;
    document.body.classList.remove('gantt-dragging');
    if (!s.bezig) return; // gewoon een klik: het detailscherm opent zoals altijd
    // De klik die op het loslaten volgt, opent niets.
    klikNegeren = true;
    setTimeout(() => { klikNegeren = false; }, 0);
    if (!s.delta) { opts.cancel(); return; }
    const [type, id] = s.plan.split(':');
    if (s.mode === 'dot') opts.commit(type, id, { quarters: s.delta }, { plan: s.plan, edge: null });
    else opts.commit(type, id, ObeyaPlanning.dragRange(s.bereik, s.mode, s.delta), { plan: s.plan, edge: s.mode === 'move' ? null : s.mode });
  }

  // Toetsenbord: Alt+pijl op een balk of stip verschuift een kwartaal; pijl
  // op een greep rekt die kant op. Geeft true als de toets gebruikt is.
  function toets(e, opts) {
    if (!opts.enabled() || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return false;
    const el = e.target.closest && e.target.closest('.gantt--editable [data-plan]');
    if (!el) return false;
    const isGreep = el.classList.contains('gantt-grip');
    if (!isGreep && !e.altKey) return false;
    e.preventDefault();
    const delta = e.key === 'ArrowLeft' ? -1 : 1;
    const [type, id] = el.dataset.plan.split(':');
    if (el.classList.contains('gantt-dot')) {
      opts.commit(type, id, { quarters: delta }, { plan: el.dataset.plan, edge: null });
      return true;
    }
    const balk = el.closest('.gantt-row').querySelector(`.gantt-bar[data-plan="${CSS.escape(el.dataset.plan)}"]`);
    if (!balk) return true;
    const bereik = { start: Number(balk.dataset.start), end: Number(balk.dataset.end) };
    const mode = isGreep ? el.dataset.edge : 'move';
    const nieuw = ObeyaPlanning.dragRange(bereik, mode, delta);
    if (nieuw.start !== bereik.start || nieuw.end !== bereik.end) opts.commit(type, id, nieuw, { plan: el.dataset.plan, edge: isGreep ? el.dataset.edge : null });
    return true;
  }

  // opts: { enabled(): of slepen nu mag, commit(type, id, wat, focus),
  //         cancel(): opnieuw tekenen zonder wijziging }.
  function init(root, opts) {
    root.addEventListener('pointerdown', (e) => begin(e, opts));
    root.addEventListener('pointermove', beweeg);
    root.addEventListener('pointerup', (e) => einde(e, opts));
    root.addEventListener('pointercancel', () => { if (sleep) { sleep = null; document.body.classList.remove('gantt-dragging'); opts.cancel(); } });
    root.addEventListener('click', (e) => {
      if (klikNegeren) { e.preventDefault(); e.stopPropagation(); klikNegeren = false; }
    }, true);
    root.addEventListener('keydown', (e) => { if (toets(e, opts)) e.stopPropagation(); }, true);
    // Escape tijdens het slepen: alles terug zoals het was (review UX-designer).
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !sleep) return;
      e.preventDefault();
      e.stopPropagation();
      const bezig = sleep.bezig;
      sleep = null;
      document.body.classList.remove('gantt-dragging');
      if (bezig) { klikNegeren = true; opts.cancel(); }
    }, true);
  }

  return { init };
})();
