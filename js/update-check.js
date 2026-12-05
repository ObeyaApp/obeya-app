// js/update-check.js
// Een nieuwere versie van de app opmerken terwijl hij openstaat. Een app op
// het beginscherm van een iPhone blijft in het geheugen staan en laadt niet
// vanzelf opnieuw, en de browser bewaart de pagina tot tien minuten. Daarom
// vraagt de app af en toe js/version.js op, buiten de cache om, en meldt hij
// het als daar een nieuwere versie staat; Verversen laadt die dan. Geen
// service worker. Via file:// niet: daar is niets te verversen.

const ObeyaUpdate = (function () {
  'use strict';

  const INTERVAL = 60 * 1000;
  let beschikbaar = null;
  let bezig = false;
  let onChange = () => {};

  // De versie uit de tekst van js/version.js, of null.
  function parse(tekst) {
    const m = /OBEYA_APP_VERSION\s*=\s*'(\d+)\.(\d+)\.(\d+)'/.exec(String(tekst || ''));
    return m ? `${m[1]}.${m[2]}.${m[3]}` : null;
  }

  // Is versie a nieuwer dan versie b?
  function isNewer(a, b) {
    const pa = String(a).split('.').map(Number);
    const pb = String(b).split('.').map(Number);
    for (let i = 0; i < 3; i += 1) {
      if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
    }
    return false;
  }

  // Eén keer kijken. Mislukt het (offline, geblokkeerd), dan gebeurt er niets.
  async function check(huidig, fetchFn) {
    if (bezig) return;
    bezig = true;
    try {
      const antwoord = await fetchFn(`js/version.js?peil=${Date.now()}`, { cache: 'no-store' });
      if (!antwoord.ok) return;
      const v = parse(await antwoord.text());
      if (v && isNewer(v, huidig) && v !== beschikbaar) {
        beschikbaar = v;
        onChange();
      }
    } catch (e) {
      // geen verbinding: later opnieuw
    } finally {
      bezig = false;
    }
  }

  // Elke minuut, en meteen als de app weer in beeld komt (terug naar de
  // app op de telefoon, terug naar het tabblad).
  function init(huidig, callback) {
    onChange = callback || onChange;
    if (typeof window === 'undefined' || typeof fetch !== 'function') return;
    if (location.protocol === 'file:') return;
    const peil = () => check(huidig, (...a) => fetch(...a));
    setInterval(peil, INTERVAL);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') peil(); });
    window.addEventListener('pageshow', (e) => { if (e.persisted) peil(); });
  }

  // De nieuwe versie laden: een ander adres, zodat ook de pagina zelf niet uit
  // de cache komt; app.js haalt het kenmerk bij het opstarten weer weg.
  function adresVoorVerversen(loc) {
    return `${loc.pathname}?ververs=${Date.now()}${loc.hash || ''}`;
  }

  return { parse, isNewer, check, init, adresVoorVerversen, available: () => beschikbaar, INTERVAL };
})();
