// js/oefenbord.js
// Het oefenbord (idee 128): de app in een eigen tabblad (index.html?oefenbord)
// met de voorbeelddata, waar je alles mag proberen. Dit script draait als
// eerste, vóór alle andere, en zorgt dat dat tabblad los staat van je eigen
// bord (eisen data-guardian, 11 december 2026):
//
// - de app krijgt een eigen opslag in het geheugen in plaats van
//   localStorage en sessionStorage. Je eigen bord in deze browser wordt dus
//   niet gelezen en niet geschreven, en bij sluiten is alles weg. Alleen je
//   kleurkeuze gaat mee, en die wordt alleen gelezen;
// - meldingen van andere tabbladen over de opslag komen hier niet binnen;
// - er gaat niets naar een andere website (GitHub): elk verzoek buiten deze
//   app wordt geweigerd, ook als iemand op het oefenbord probeert te
//   verbinden.
//
// Zonder ?oefenbord in het adres doet dit script niets.

const ObeyaOefenbord = (function () {
  // Wat uit de echte opslag mee mag naar het oefenbord (alleen lezen).
  const MEE = ['obeya-kleuren'];

  function isOefenAdres(search) {
    return /[?&]oefenbord(?:[=&]|$)/.test(String(search || ''));
  }

  // Een opslag in het geheugen met dezelfde functies als localStorage.
  // `bron` is de echte opslag (of niets); alleen de sleutels in `mee` worden
  // eruit gelezen, er wordt nooit in geschreven.
  function geheugenOpslag(bron, mee) {
    const data = new Map();
    (mee || []).forEach((k) => {
      try {
        const v = bron && bron.getItem(k);
        if (v !== null && v !== undefined) data.set(k, String(v));
      } catch (e) { /* geen toegang: dan niet */ }
    });
    return {
      getItem: (k) => (data.has(String(k)) ? data.get(String(k)) : null),
      setItem: (k, v) => { data.set(String(k), String(v)); },
      removeItem: (k) => { data.delete(String(k)); },
      clear: () => { data.clear(); },
      key: (i) => Array.from(data.keys())[i] ?? null,
      get length() { return data.size; },
    };
  }

  // Alleen verzoeken binnen de app zelf (zoals data/obeya.json).
  function magNaar(adres, hier) {
    try {
      const url = new URL(typeof adres === 'string' ? adres : adres && adres.url, hier.href);
      return url.origin === hier.origin && url.origin !== 'null';
    } catch (e) {
      return false;
    }
  }

  // Geeft true als de opslag echt vervangen is; anders verandert er niets en
  // start het oefenbord niet (review data-guardian: liever geen oefenbord dan
  // een oefenbord dat in je eigen bord schrijft).
  function installeer(win) {
    const echt = (naam) => { try { return win[naam]; } catch (e) { return null; } };
    const lokaal = geheugenOpslag(echt('localStorage'), MEE);
    const sessie = geheugenOpslag(null, []);
    try {
      Object.defineProperty(win, 'localStorage', { configurable: true, get: () => lokaal });
      Object.defineProperty(win, 'sessionStorage', { configurable: true, get: () => sessie });
    } catch (e) {
      return false;
    }
    if (echt('localStorage') !== lokaal || echt('sessionStorage') !== sessie) return false;
    // Een ander tabblad dat zijn opslag wijzigt, gaat dit tabblad niet aan.
    if (typeof win.addEventListener === 'function') {
      win.addEventListener('storage', (e) => { e.stopImmediatePropagation(); }, true);
    }
    const eigenFetch = typeof win.fetch === 'function' ? win.fetch.bind(win) : null;
    win.fetch = (adres, init) => (eigenFetch && magNaar(adres, win.location)
      ? eigenFetch(adres, init)
      : Promise.reject(new Error('Op het oefenbord gaat er niets naar buiten: verbinden en delen kan hier niet.')));
    return true;
  }

  const gevraagd = typeof window !== 'undefined' && !!window && typeof location !== 'undefined' && isOefenAdres(location.search);
  const actief = gevraagd && installeer(window);
  // Lukt dat niet in deze browser, dan meteen terug naar het gewone adres,
  // vóór de app opstart: daar staat gewoon je eigen bord.
  if (gevraagd && !actief) {
    try { window.alert('Het oefenbord kan in deze browser niet starten. Je gaat terug naar je eigen bord.'); } catch (e) { /* geen melding mogelijk */ }
    location.replace(location.pathname + location.hash);
  }

  return { actief, isOefenAdres, geheugenOpslag, magNaar, installeer, MEE };
})();
