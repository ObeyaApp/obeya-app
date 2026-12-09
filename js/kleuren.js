// js/kleuren.js — kleurenschema's per persoon (idee 106): de vaste paletten, een
// eigen kleur, en licht of donker. Een eigen kleur wordt in OKLCH afgeleid tot
// de kleuren die de app nodig heeft, en waar nodig donkerder (of in de donkere
// modus lichter) gemaakt tot tekst erin leesbaar is (4,5:1). Puur: geen DOM,
// geen opslag; js/kleurenschema.js past het toe.
const ObeyaKleuren = (function () {
  'use strict';

  // Waar de merkkleur als tekst op staat: wit, de achtergrond en een vlak; in
  // de donkere modus de donkere tegenhangers (css/styles.css, blok donker).
  const ONDERGRONDEN = ['#ffffff', '#f1f4f3', '#eef1f1'];
  const DONKERE_ONDERGRONDEN = ['#11171a', '#1b2225', '#242b2f'];
  const MODI = ['systeem', 'licht', 'donker'];

  // Per palet de kleuren die het scherm draagt. Gracht is de standaard en is
  // gelijk aan :root in css/styles.css (tests/kleuren.test.js bewaakt dat).
  // In de donkere modus is de merkkleur licht en de tekst erop donker.
  const PALETTEN = {
    gracht: {
      naam: 'Gracht',
      kleuren: { brand: '#234559', hover: '#16303f', onBrand: '#ffffff', focus: '#2b6ca3', selectie: '#e8eef7', topbar: '#14263a', topbarMuted: '#b8c4d0' },
      donker: { brand: '#9ec4dc', hover: '#b1d7f0', onBrand: '#021826', focus: '#7eb9dd', selectie: '#19394c', topbar: '#102430', topbarMuted: '#a8b3b9' },
    },
    delfts: {
      naam: 'Delfts blauw',
      kleuren: { brand: '#2a519c', hover: '#153a83', onBrand: '#ffffff', focus: '#3e66b3', selectie: '#e7effc', topbar: '#16243c', topbarMuted: '#bbc5d5' },
      donker: { brand: '#9bbeff', hover: '#b9d2ff', onBrand: '#0c1628', focus: '#87b1fd', selectie: '#27354f', topbar: '#182233', topbarMuted: '#a8b3b9' },
    },
    heide: {
      naam: 'Heide',
      kleuren: { brand: '#573c7f', hover: '#412667', onBrand: '#ffffff', focus: '#73599e', selectie: '#f0ecfa', topbar: '#281e39', topbarMuted: '#c6c1d2' },
      donker: { brand: '#c7aff5', hover: '#d9c6fe', onBrand: '#191125', focus: '#bca1ed', selectie: '#392f4b', topbar: '#241e30', topbarMuted: '#a8b3b9' },
    },
    grafiet: {
      naam: 'Grafiet',
      kleuren: { brand: '#30363b', hover: '#1d2227', onBrand: '#ffffff', focus: '#2d6da5', selectie: '#eceff1', topbar: '#1f2529', topbarMuted: '#bec5cb' },
      donker: { brand: '#b7bfc5', hover: '#cbd2d8', onBrand: '#11171b', focus: '#7db7ee', selectie: '#30363b', topbar: '#1d2227', topbarMuted: '#a8b3b9' },
    },
  };
  const STANDAARD = 'gracht';
  // De eigen kleur waarmee je begint, tot je zelf een kiest: groenblauw, ver
  // van de statuskleuren.
  const EIGEN_STANDAARD = '#2f6f73';

  // De custom properties in css/styles.css per kleur.
  const TOKENS = {
    brand: '--obeya-brand',
    hover: '--obeya-brand-hover',
    onBrand: '--obeya-on-brand',
    focus: '--obeya-focus',
    selectie: '--obeya-selected-bg',
    topbar: '--obeya-topbar',
    topbarMuted: '--obeya-topbar-muted',
  };

  // ---------- kleur rekenen ----------

  function normaal(hex) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return null;
    const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
    return `#${h.toLowerCase()}`;
  }

  function naarRgb(hex) {
    const h = normaal(hex).slice(1);
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  }

  function naarHex(rgb) {
    return `#${rgb.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
  }

  const lineair = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const gamma = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

  function luminantie(hex) {
    const [r, g, b] = naarRgb(hex).map(lineair);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function contrast(a, b) {
    const [x, y] = [luminantie(a), luminantie(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  }

  // sRGB → OKLab → OKLCH (Björn Ottosson, 2020).
  function naarOklch(hex) {
    const [r, g, b] = naarRgb(hex).map(lineair);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
    const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
    const C = Math.sqrt(A * A + B * B);
    const H = C < 1e-4 ? 0 : (Math.atan2(B, A) * 180 / Math.PI + 360) % 360;
    return { L, C, H };
  }

  function oklchNaarRgb(L, C, H) {
    const h = H * Math.PI / 180;
    const A = C * Math.cos(h);
    const B = C * Math.sin(h);
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const s = (L - 0.0894841775 * A - 1.2914855480 * B) ** 3;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
    ];
  }

  // Een OKLCH-kleur als hex; buiten sRGB gaat eerst de verzadiging omlaag.
  function oklch(L, C, H) {
    let c = Math.max(0, C);
    let rgb = oklchNaarRgb(L, c, H);
    while (c > 0 && rgb.some((v) => v < -1e-4 || v > 1 + 1e-4)) {
      c = Math.max(0, c - 0.005);
      rgb = oklchNaarRgb(L, c, H);
    }
    return naarHex(rgb.map(gamma));
  }

  const leesbaarOpAlles = (hex) => ONDERGRONDEN.every((o) => contrast(hex, o) >= 4.5);

  // De statuskleuren (Op koers, Aandacht nodig, Buiten koers) in OKLCH-tint.
  // Een eigen kleur in de buurt daarvan kan met een status verward worden.
  const STATUS_TINTEN = [
    { naam: 'rood', tint: naarOklch('#a23f30').H },
    { naam: 'oranje', tint: naarOklch('#8a5a0f').H },
    { naam: 'groen', tint: naarOklch('#2f7a4d').H },
  ];

  const STATUS_NAAM = { rood: 'Buiten koers', oranje: 'Aandacht nodig', groen: 'Op koers' };

  function lijktOpStatus(lch) {
    if (lch.C < 0.06) return null;
    const hit = STATUS_TINTEN.find((s) => {
      const d = Math.abs(lch.H - s.tint) % 360;
      return Math.min(d, 360 - d) <= 22;
    });
    return hit ? hit.naam : null;
  }

  // Een eigen kleur → de kleuren van een palet. null bij een ongeldige kleur.
  function afleiden(invoer) {
    const hex = normaal(invoer);
    if (!hex) return null;
    const lch = naarOklch(hex);
    // De merkkleur staat als tekst ook op de selectiekleur (review ui-designer).
    const selectie = oklch(0.95, Math.min(0.35 * lch.C, 0.02), lch.H);
    const leesbaar = (c) => leesbaarOpAlles(c) && contrast(c, selectie) >= 4.5;
    let brand = hex;
    let L = lch.L;
    while (!leesbaar(brand) && L > 0.05) {
      L -= 0.01;
      brand = oklch(L, lch.C, lch.H);
    }
    const b = naarOklch(brand);
    let topbarMuted = oklch(0.84, Math.min(lch.C, 0.03), lch.H);
    const topbar = oklch(0.26, Math.min(lch.C, 0.05), lch.H);
    let ml = 0.84;
    while (contrast(topbarMuted, topbar) < 4.5 && ml < 0.98) {
      ml += 0.02;
      topbarMuted = oklch(ml, Math.min(lch.C, 0.03), lch.H);
    }
    // Bijna zwart wordt bij aanwijzen iets lichter; anders iets donkerder.
    // Een grijze kleur heeft geen tint: dan blijft de focusring het vaste blauw.
    return {
      kleuren: {
        brand,
        hover: oklch(b.L >= 0.3 ? b.L - 0.08 : Math.max(b.L + 0.08, 0.25), b.C, b.H),
        onBrand: '#ffffff',
        focus: lch.C < 0.02 ? PALETTEN[STANDAARD].kleuren.focus : oklch(0.52, Math.min(0.14, Math.max(0.08, lch.C)), lch.H),
        selectie,
        topbar,
        topbarMuted,
      },
      aangepast: brand !== hex,
      lijktOp: lijktOpStatus(lch),
    };
  }

  // Dezelfde eigen kleur voor de donkere modus: licht genoeg om als tekst op
  // de donkere vlakken te staan, met donkere tekst erop.
  function afleidenDonker(invoer) {
    const hex = normaal(invoer);
    if (!hex) return null;
    const lch = naarOklch(hex);
    const c = Math.min(lch.C, 0.10);
    const selectie = oklch(0.30, Math.min(lch.C, 0.05), lch.H);
    const leesbaar = (x) => DONKERE_ONDERGRONDEN.every((o) => contrast(x, o) >= 4.5) && contrast(x, selectie) >= 4.5;
    let L = 0.80;
    let brand = oklch(L, c, lch.H);
    while (!leesbaar(brand) && L < 0.97) {
      L += 0.01;
      brand = oklch(L, c, lch.H);
    }
    const b = naarOklch(brand);
    const topbar = oklch(0.22, Math.min(lch.C, 0.04), lch.H);
    let ml = 0.78;
    let topbarMuted = oklch(ml, Math.min(lch.C, 0.02), lch.H);
    while (contrast(topbarMuted, topbar) < 4.5 && ml < 0.98) {
      ml += 0.02;
      topbarMuted = oklch(ml, Math.min(lch.C, 0.02), lch.H);
    }
    return {
      kleuren: {
        brand,
        hover: oklch(Math.min(0.97, b.L + 0.06), b.C, b.H),
        onBrand: oklch(0.18, Math.min(lch.C, 0.04), lch.H),
        focus: lch.C < 0.02 ? PALETTEN[STANDAARD].donker.focus : oklch(0.75, Math.min(0.12, Math.max(0.06, lch.C)), lch.H),
        selectie,
        topbar,
        topbarMuted,
      },
      aangepast: true,
      lijktOp: lijktOpStatus(lch),
    };
  }

  // De keuze zoals hij bewaard wordt: { palet, eigen, modus }; `donker` zegt of
  // de donkere modus nu geldt (bij Systeem beslist het systeem, in
  // js/kleurenschema.js). Alles wat niet klopt valt terug op de standaard,
  // zodat een kapotte waarde nooit de app breekt.
  function kies(keuze, donker) {
    const k = keuze && typeof keuze === 'object' ? keuze : {};
    const modus = MODI.includes(k.modus) ? k.modus : MODI[0];
    const d = !!donker;
    if (k.palet === 'eigen') {
      const eigen = k.eigen === undefined || k.eigen === null ? EIGEN_STANDAARD : k.eigen;
      const a = d ? afleidenDonker(eigen) : afleiden(eigen);
      if (a) return { palet: 'eigen', eigen: normaal(eigen), modus, donker: d, kleuren: a.kleuren, aangepast: a.aangepast, lijktOp: a.lijktOp };
    }
    const id = Object.prototype.hasOwnProperty.call(PALETTEN, k.palet) ? k.palet : STANDAARD;
    return { palet: id, eigen: normaal(k.eigen), modus, donker: d, kleuren: d ? PALETTEN[id].donker : PALETTEN[id].kleuren, aangepast: false, lijktOp: null };
  }

  // Wat de app bij een eigen kleur zegt: of hij donkerder is gemaakt, en of
  // hij op een statuskleur lijkt.
  function uitleg(k) {
    if (!k || k.palet !== 'eigen') return '';
    const zinnen = [];
    if (k.aangepast) zinnen.push(k.donker
      ? `In de donkere modus een lichtere versie (${k.kleuren.brand}), zodat tekst in deze kleur goed leesbaar blijft.`
      : `Iets donkerder gemaakt (${k.kleuren.brand}), zodat tekst in deze kleur goed leesbaar blijft.`);
    if (k.lijktOp) zinnen.push(`Deze kleur lijkt op het ${k.lijktOp} van ${STATUS_NAAM[k.lijktOp]}. Kies liever een andere tint, zodat niemand hem met een status verwart.`);
    return zinnen.join(' ');
  }

  return { PALETTEN, STANDAARD, EIGEN_STANDAARD, MODI, TOKENS, afleiden, afleidenDonker, kies, uitleg, contrast, normaal, naarOklch, oklch };
})();
