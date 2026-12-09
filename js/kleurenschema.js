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

  // Het systeem van de computer of telefoon: licht of donker.
  function systeemDonker() {
    try {
      return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
    } catch (e) {
      return false;
    }
  }

  function isDonker(keuze) {
    const modus = ObeyaKleuren.kies(keuze).modus;
    return modus === 'donker' || (modus === 'systeem' && systeemDonker());
  }

  // Het standaardpalet in licht staat al in :root; al het andere overschrijft
  // de tokens op <html>. data-thema zet het donkere blok in css/styles.css aan
  // (alleen op het scherm: printen blijft licht); color-scheme maakt ook de
  // onderdelen van de browser zelf donker, zoals schuifbalken en kalenders.
  function pasToe(keuze) {
    const k = ObeyaKleuren.kies(keuze, isDonker(keuze));
    const html = document.documentElement;
    Object.keys(ObeyaKleuren.TOKENS).forEach((naam) => {
      const prop = ObeyaKleuren.TOKENS[naam];
      if (k.palet === ObeyaKleuren.STANDAARD && !k.donker) html.style.removeProperty(prop);
      else html.style.setProperty(prop, k.kleuren[naam]);
    });
    // Wat op papier staat (de geeltjes op de muur) blijft licht, ook in de
    // donkere modus; daar hoort de lichte merkkleur van dit palet bij.
    if (k.donker) {
      const licht = ObeyaKleuren.kies(keuze, false).kleuren;
      html.style.setProperty('--obeya-brand-papier', licht.brand);
      html.style.setProperty('--obeya-brand-papier-hover', licht.hover);
    } else {
      html.style.removeProperty('--obeya-brand-papier');
      html.style.removeProperty('--obeya-brand-papier-hover');
    }
    html.setAttribute('data-palet', k.palet);
    html.setAttribute('data-thema', k.donker ? 'donker' : 'licht');
    html.style.colorScheme = k.donker ? 'dark' : 'light';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', k.kleuren.topbar);
    return k;
  }

  function huidig() {
    const keuze = lees();
    return ObeyaKleuren.kies(keuze, isDonker(keuze));
  }

  // Bewaart { palet, eigen, modus } en past het toe. De eigen kleur blijft
  // bewaard, ook als je even een palet kiest, zodat je er zo naar terug kunt.
  function bewaar(wijziging) {
    const oud = lees();
    const nieuw = { palet: wijziging.palet || oud.palet, eigen: wijziging.eigen || oud.eigen, modus: wijziging.modus || oud.modus };
    try {
      const s = opslag();
      if (s) s.setItem(KEY, JSON.stringify(nieuw));
    } catch (e) { /* vol of uitgezet: dan alleen voor nu */ }
    return pasToe(nieuw);
  }

  pasToe(lees());

  // Zet iemand zijn systeem op donker terwijl de app openstaat, dan volgt de
  // app meteen (alleen bij Zoals je systeem; pasToe kijkt dat zelf na).
  try {
    if (typeof matchMedia === 'function') {
      const mq = matchMedia('(prefers-color-scheme: dark)');
      const volg = () => {
        const k = pasToe(lees());
        if (k.modus === 'systeem' && typeof CustomEvent === 'function') document.dispatchEvent(new CustomEvent('obeya-kleuren-systeem'));
      };
      if (mq.addEventListener) mq.addEventListener('change', volg);
      else if (mq.addListener) mq.addListener(volg);
    }
  } catch (e) { /* geen systeeminstelling: dan blijft het licht */ }

  return { KEY, huidig, bewaar, pasToe };
})();
