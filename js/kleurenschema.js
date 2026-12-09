// js/kleurenschema.js — het kleurenschema van deze browser (idee 106).
// Staat in <head>, direct na js/kleuren.js, zodat de app meteen in de gekozen
// kleuren verschijnt en niet eerst even in de standaardkleuren. De keuze geldt
// alleen voor deze browser en gaat nooit mee met het bord.
const ObeyaKleurenschema = (function () {
  'use strict';

  const KEY = 'obeya-kleuren';

  function opslag() {
    try { return localStorage; } catch (e) { return null; }
  }

  function lees() {
    try {
      const s = opslag();
      return JSON.parse((s && s.getItem(KEY)) || 'null') || {};
    } catch (e) {
      return {};
    }
  }

  // Het standaardpalet staat al in :root; een ander palet of een eigen kleur
  // overschrijft de tokens op <html>. De kleur van de browserbalk gaat mee.
  function pasToe(keuze) {
    const k = ObeyaKleuren.kies(keuze);
    const html = document.documentElement;
    Object.keys(ObeyaKleuren.TOKENS).forEach((naam) => {
      const prop = ObeyaKleuren.TOKENS[naam];
      if (k.palet === ObeyaKleuren.STANDAARD) html.style.removeProperty(prop);
      else html.style.setProperty(prop, k.kleuren[naam]);
    });
    html.setAttribute('data-palet', k.palet);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', k.kleuren.topbar);
    return k;
  }

  function huidig() {
    return ObeyaKleuren.kies(lees());
  }

  // Bewaart { palet, eigen } en past het toe. De eigen kleur blijft bewaard,
  // ook als je even een palet kiest, zodat je er zo naar terug kunt.
  function bewaar(wijziging) {
    const oud = lees();
    const nieuw = { palet: wijziging.palet || oud.palet, eigen: wijziging.eigen || oud.eigen };
    try {
      const s = opslag();
      if (s) s.setItem(KEY, JSON.stringify(nieuw));
    } catch (e) { /* vol of uitgezet: dan alleen voor nu */ }
    return pasToe(nieuw);
  }

  pasToe(lees());

  return { KEY, huidig, bewaar, pasToe };
})();
