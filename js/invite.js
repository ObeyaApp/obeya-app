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

  // { subject, body } of null als de gegevens niet kloppen.
  // o: { owner, repo, link, boardName, sender }
  function mail(o) {
    const g = o || {};
    if (!NAAM.test(String(g.owner || '')) || !NAAM.test(String(g.repo || '')) || !/^https?:\/\/\S+$/.test(String(g.link || ''))) return null;
    const bord = String(g.boardName || '').trim().replace(/\s+/g, ' ').slice(0, 120);
    const regels = tokenSettings(g.owner, g.repo).map(([veld, keuze]) => `   - ${veld}: ${keuze}`);
    const body = [
      'Hoi,',
      '',
      `Ons team werkt met ${bord ? `het Obeya-bord "${bord}"` : 'een Obeya-bord'}. Zo doe je mee; reken op een kwartier, één keer.`,
      '',
      `1. Maak een gratis GitHub-account als je er nog geen hebt: ${SIGNUP_URL}. Stuur mij je gebruikersnaam.`,
      `2. Je krijgt van GitHub een uitnodiging voor de organisatie ${g.owner}. Klik in die mail op Join.`,
      `3. Maak een sleutel (token), een soort wachtwoord waarmee de app namens jou het bord leest en opslaat: ${TOKEN_URL}`,
      '   Kies daar (de namen staan in het Engels, zoals op GitHub):',
      ...regels,
      '   Klik Generate token en kopieer de sleutel meteen. Bewaar hem in je wachtwoordbeheerder en deel hem met niemand.',
      `4. Open deze link: ${g.link}`,
      '   Plak je sleutel, klik Opslaan & testen en daarna Ophalen van team. Lukt dat nog niet, dan moet ik je sleutel misschien eerst goedkeuren; laat het me even weten.',
      '5. Kies bij Instellingen → Team en opslag onder "Jij bent" je eigen naam.',
      '',
      'Vastgelopen? In de app staat de handleiding onder het vraagteken (Aan de slag).',
      '',
      'Groet,',
      String(g.sender || '').trim().replace(/\s+/g, ' ').slice(0, 80),
    ].join('\n').replace(/\n+$/, '');
    return { subject: bord ? `Uitnodiging: ${bord}` : 'Uitnodiging: ons Obeya-bord', body };
  }

  // Een nieuwe e-mail met alleen het onderwerp; de tekst plak je erin. Met de
  // tekst erbij wordt het adres langer dan 2000 tekens, en dan kapt Outlook op
  // Windows hem stil af. De ontvanger vul je zelf in.
  function mailtoUrl(m) {
    if (!m) return '';
    return `mailto:?subject=${encodeURIComponent(m.subject)}`;
  }

  return { mail, mailtoUrl, tokenSettings };
})();
