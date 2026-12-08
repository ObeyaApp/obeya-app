// js/invite.js
// Teamleden uitnodigen (idee 119): de e-mail aan een nieuw teamlid, samengesteld
// uit de gegevens van het bord (organisatie, data-repo, de link). Puur: geen
// opslag, geen scherm, zodat het los te testen is. Er staat geen enkel team of
// repo in de broncode; alles komt uit de verbinding in deze browser.

const ObeyaInvite = (function () {
  'use strict';

  const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new';
  const SIGNUP_URL = 'https://github.com/signup';
  // Alleen namen zoals GitHub ze in een adres toestaat; anders geen e-mail.
  const NAAM = /^[A-Za-z0-9._-]{1,100}$/;

  // De instellingen van de sleutel, als regels [veld, keuze]. Members:
  // Read-only laat de app de teams lezen (wie mag bevestigen). Een bord op een
  // persoonlijk account krijgt geen uitnodiging: daar kan een collega met een
  // eigen sleutel niet bij (de app waarschuwt de beheerder daarvoor).
  function tokenSettings(owner, repo) {
    return [
      ['Token name', 'Obeya-app'],
      ['Resource owner', owner],
      ['Expiration', '90 dagen'],
      ['Repository access', `Only select repositories → ${repo}`],
      ['Repository permissions → Contents', 'Read and write'],
      ['Repository permissions → Issues', 'Read and write'],
      ['Organization permissions → Members', 'Read-only'],
    ];
  }

  // De kop van de opgemaakte e-mail: het logo naast de app, dus op hetzelfde
  // adres als de link (GitHub Pages of de eigen hosting). Leeg via file://.
  function kopUrl(basis) {
    const b = String(basis || '').replace(/[?#].*$/, '');
    if (!/^https?:\/\/[^\s"'<>]+$/.test(b)) return '';
    return `${b.replace(/[^/]*$/, '')}img/mail-kop.png`;
  }

  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // Een regel als reeks stukken: tekst, of { url } voor een link. Zo komt
  // dezelfde inhoud als platte tekst en als opgemaakte e-mail uit één bron.
  const alsTekst = (stukken) => stukken.map((s) => (typeof s === 'string' ? s : s.url)).join('');
  const alsHtml = (stukken) => stukken.map((s) => (typeof s === 'string' ? esc(s) : `<a href="${esc(s.url)}">${esc(s.url)}</a>`)).join('');

  const LETTER = 'font-family:Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1f2933';

  // { subject, body, html } of null als de gegevens niet kloppen. body is de
  // platte tekst (het tekstvak en mailprogramma's zonder opmaak), html dezelfde
  // mail opgemaakt met het logo bovenaan, als o.logo een http(s)-adres is.
  // o: { owner, repo, link, boardName, sender, logo }
  function mail(o) {
    const g = o || {};
    if (!NAAM.test(String(g.owner || '')) || !NAAM.test(String(g.repo || '')) || !/^https?:\/\/\S+$/.test(String(g.link || ''))) return null;
    const bord = String(g.boardName || '').trim().replace(/\s+/g, ' ').slice(0, 120);
    const afzender = String(g.sender || '').trim().replace(/\s+/g, ' ').slice(0, 80);
    const intro = `Ons team werkt met ${bord ? `het Obeya-bord "${bord}"` : 'een Obeya-bord'}. Zo doe je mee; reken op een kwartier, één keer.`;
    const stappen = [
      { regel: ['Maak een gratis GitHub-account als je er nog geen hebt: ', { url: SIGNUP_URL }, '. Stuur mij je gebruikersnaam.'] },
      {
        regel: [`Je krijgt van GitHub een uitnodiging voor de organisatie ${g.owner}. Klik in die mail op Join.`],
        onder: [['Vraagt GitHub om tweestapsverificatie (2FA), zet die dan eerst aan bij Settings → Password and authentication, bijvoorbeeld met Microsoft Authenticator; anders kun je niet lid worden.']],
      },
      {
        regel: ['Maak een sleutel (token), een soort wachtwoord waarmee de app namens jou het bord leest en opslaat: ', { url: TOKEN_URL }],
        onder: [
          ['Kies daar (de namen staan in het Engels, zoals op GitHub):'],
          { rijen: tokenSettings(g.owner, g.repo) },
          ['Klik Generate token en kopieer de sleutel meteen. Bewaar hem in je wachtwoordbeheerder en deel hem met niemand.'],
        ],
      },
      {
        regel: ['Open deze link: ', { url: g.link }],
        onder: [['Plak je sleutel, klik Opslaan & testen en daarna Ophalen van team. Lukt dat nog niet, dan moet ik je sleutel misschien eerst goedkeuren; laat het me even weten.']],
      },
      { regel: ['Kies bij Instellingen → Team en opslag onder "Jij bent" je eigen naam.'] },
    ];
    const slot = 'Vastgelopen? In de app staat de handleiding onder het vraagteken (Aan de slag).';

    const body = [
      'Hoi,',
      '',
      intro,
      '',
      ...stappen.flatMap((s, i) => [
        `${i + 1}. ${alsTekst(s.regel)}`,
        ...(s.onder || []).flatMap((o2) => (o2.rijen ? o2.rijen.map(([veld, keuze]) => `   - ${veld}: ${keuze}`) : [`   ${alsTekst(o2)}`])),
      ]),
      '',
      slot,
      '',
      'Groet,',
      afzender,
    ].join('\n').replace(/\n+$/, '');

    const logo = /^https?:\/\/[^\s"'<>]+$/.test(String(g.logo || '')) ? String(g.logo) : '';
    const html = `<div style="${LETTER};max-width:600px">`
      + (logo ? `<p style="margin:0 0 20px"><img src="${esc(logo)}" alt="Obeya, het digitale bord van je team" width="600" height="120" style="display:block;width:100%;max-width:600px;height:auto;border:0"></p>` : '')
      + `<p style="margin:0 0 12px">Hoi,</p>`
      + `<p style="margin:0 0 12px">${esc(intro)}</p>`
      + `<ol style="margin:0 0 12px;padding-left:24px">${stappen.map((s) => `<li style="margin:0 0 8px">${alsHtml(s.regel)}${(s.onder || []).map((o2) => (o2.rijen
        ? `<ul style="margin:4px 0;padding-left:20px">${o2.rijen.map(([veld, keuze]) => `<li>${esc(veld)}: <strong>${esc(keuze)}</strong></li>`).join('')}</ul>`
        : `<div>${alsHtml(o2)}</div>`)).join('')}</li>`).join('')}</ol>`
      + `<p style="margin:0 0 12px">${esc(slot)}</p>`
      + `<p style="margin:0">Groet,${afzender ? `<br>${esc(afzender)}` : ''}</p>`
      + '</div>';
    return { subject: bord ? `Uitnodiging: ${bord}` : 'Uitnodiging: ons Obeya-bord', body, html };
  }

  // Een nieuwe e-mail met alleen het onderwerp; de tekst plak je erin. Met de
  // tekst erbij wordt het adres langer dan 2000 tekens, en dan kapt Outlook op
  // Windows hem stil af. De ontvanger vul je zelf in.
  function mailtoUrl(m) {
    if (!m) return '';
    return `mailto:?subject=${encodeURIComponent(m.subject)}`;
  }

  return { mail, mailtoUrl, tokenSettings, kopUrl };
})();
