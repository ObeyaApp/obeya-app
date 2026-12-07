---
titel: Aan de slag
groep: Beginnen
volgorde: 1
---
**Waarom:** een Obeya werkt alleen als iedereen naar hetzelfde, actuele bord kijkt. Zie [Valkuilen](pagina:obeya-methode#valkuilen).

::: nieuw 2026-12-03
# Wat je nodig hebt

Het bord van je team staat in een afgeschermde opslag op GitHub (een *data-repo*), in de organisatie van je team. De app praat daar rechtstreeks mee vanuit je browser. Je hebt nodig:

- een GitHub-account (gratis);
- toegang tot de organisatie van je team, die regelt de beheerder;
- een eigen sleutel (*token*), die je zelf maakt.

Reken op een kwartier, één keer. Tot je verbonden bent, zie je een verzonnen voorbeeldbord; wat je daar verandert, blijft in je eigen browser.

Zet je zelf een bord op voor je team? Begin dan bij [Een eigen bord opzetten](pagina:eigen-bord).

# Stap 1: een GitHub-account

1. Maak een account op [github.com/signup](https://github.com/signup), als je er nog geen hebt.
2. Zet tweestapsverificatie aan: je profielfoto rechtsboven → **Settings** → **Password and authentication**.
3. Geef je gebruikersnaam door aan de beheerder van het bord.

# Stap 2: de uitnodiging accepteren

De beheerder nodigt je uit voor de organisatie van je team. Je krijgt een mail van GitHub; klik op **Join**. Pas daarna kun je een sleutel voor die organisatie maken.

# Stap 3: een eigen sleutel maken

Maak de sleutel op [github.com/settings/personal-access-tokens/new](https://github.com/settings/personal-access-tokens/new):

| Veld | Wat je kiest |
| --- | --- |
| Token name | bijvoorbeeld *Obeya-app* |
| Resource owner | **de organisatie van je team** (niet je eigen naam) |
| Expiration | 90 dagen |
| Repository access | **Only select repositories** → het data-repo van je team |
| Repository permissions → Contents | **Read and write** |
| Repository permissions → Issues | **Read and write** (inbox en feedback) |
| Organization permissions → Members | **Read-only** (zodat de app weet wie mag bevestigen) |

Klik **Generate token** en kopieer de code meteen: GitHub laat hem maar één keer zien. Bewaar hem in je wachtwoordbeheerder en deel hem met niemand, ook niet met een collega. Vraagt GitHub om goedkeuring, dan keurt de beheerder hem goed.

# Stap 4: verbinden

1. Open de link naar het bord die je van de beheerder kreeg: het verbindingsvenster opent met het adres al ingevuld. Geen link? Klik rechtsboven op **Alleen in deze browser** (de doorgestreepte wolk) en dan op **Verbinden met team**, en vul bij **Eigenaar** de organisatie in (niet je eigen naam) en bij **Repo** de naam van het data-repo. Vooraf ingevuld is er niets: de app is voor iedereen dezelfde.
2. Bovenaan staat bij **Bord** het adres: de organisatie en het data-repo. Is dat het bord dat de beheerder doorgaf, plak dan alleen je sleutel. Staat er een ander bord, kies **Ander bord** en vul het juiste adres in.
3. Klik **Opslaan & testen**. Staat er "Verbonden als …", dan is het gelukt.
4. Klik **Ophalen van team**: het voorbeeldbord maakt plaats voor het bord van je team.
5. Kies bij [Instellingen](pagina:instellingen) → **Team en opslag** onder **Jij bent** je eigen naam. Zo staat bij elke wijziging wie het deed.

Dit doe je één keer per computer of browser.

# Op je telefoon

Je kunt de app op je telefoon zetten; hij opent dan schermvullend met een eigen icoon, zonder adresbalk. Na je eerste klik in de app biedt hij dat zelf aan met een balk onderin; met **Niet nu** zie je die een maand niet. In het menu **≡** staat ook **Als app installeren**.

- **iPhone:** open de app in Safari, tik op **Deel** (het vierkantje met de pijl) en kies **Zet op beginscherm**. Stond hij er al zonder het juiste icoon, haal hem dan weg en zet hem opnieuw op het beginscherm: de iPhone haalt het icoon alleen op bij het toevoegen.
- **Android:** open de app in Chrome, tik op **⋮** en kies **App installeren** of **Toevoegen aan startscherm**.

De app werkt dan nog steeds via internet: ophalen en delen gaan zoals altijd. Verbinden doe je op de telefoon één keer opnieuw (stap 4).

Op de telefoon staat bovenin één regel: de naam van het bord, de wolk van het team (tik erop om op te halen of te delen), **+** om iets toe te voegen en het menu **≡**. In het menu staan de beoordelingsronde, de visie, de instellingen, hulp, feedback en het versienummer. Daaronder schuif je opzij langs de tabbladen. **Filter** opent de filters in een blad van onderen en het vergrootglas het zoekveld; zie [Filters en zoeken](pagina:filters#op-de-telefoon). Een detailscherm vult het hele scherm: de pijl linksboven of de terugknop van je telefoon brengt je terug.

# Daarna

- Begin met **Ophalen van team** en eindig met **Delen met team**; zie [Samenwerken](pagina:samenwerken#ophalen-en-delen).
- Je sleutel verloopt na 90 dagen: maak een nieuwe en vul die in bij **Team en opslag** → **Verbinding wijzigen**.
- Staat er een nieuwere versie van de app online terwijl je hem gebruikt, dan zegt een balk bovenaan **Er is een nieuwe versie van de app**; tik op **Verversen** om hem te laden. Dat geldt ook voor de app op je beginscherm, die anders de oude versie open houdt.
- Na een update staat **Nieuw** naast het versienummer (op de telefoon een stip op het menu **≡**); klik erop om te zien wat er veranderd is.
- Iets dat beter kan? Klik rechtsboven op [Feedback](pagina:samenwerken#feedback-geven) (op de telefoon in het menu **≡**).
:::
