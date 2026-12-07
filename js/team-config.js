// js/team-config.js
// Vaste instellingen voor dit team, gelijk voor iedereen die de app opent.
// Hier hoort nooit een token in: dit bestand staat gewoon in git.

const ObeyaTeamConfig = Object.freeze({
  // Het GitHub-repo waarin het team de Obeya-data deelt. Het staat bij
  // niemand vooraf ingevuld (de app is openbaar en dit bord is van één team);
  // teamleden openen de link uit Team en opslag. De app herkent dit bord wel:
  // daarvoor geldt het GitHub-team hieronder. Leeg laten als er geen vast
  // repo is.
  // Volgens de vaste naamgeving obeya-data-<team> (idee 113, 7 december 2026).
  dataRepo: 'https://github.com/ObeyaApp/obeya-data-online-dienstverlening',
  // Waar het data-repo eerder stond. Wie dat adres nog heeft opgeslagen,
  // krijgt vanzelf het nieuwe (verhuisd naar de organisatie op 25 november
  // 2026, hernoemd op 7 december 2026).
  formerDataRepos: ['https://github.com/GemLDBTOD22/obeya_back-end', 'https://github.com/ObeyaApp/obeya_back-end'],
  // Wie mag bevestigen, bepaalt dit team in de GitHub-organisatie van het
  // data-repo (de naam in het adres van het team, bijv. .../teams/bevestigers).
  // Geldt alleen als je met het teamrepo verbonden bent; zonder verbinding
  // (het demobord) gelden de rollen in de app. Leeg laten om alleen de rollen
  // te gebruiken.
  confirmTeam: 'bevestigers',
});
