---
titel: Een eigen bord opzetten
groep: Beginnen
volgorde: 2
---
**Waarom:** een Obeya is van het team zelf: één gedeeld bord dat het team bijhoudt, op een plek die het team beheert. Zie [Waarom een Obeya?](pagina:obeya-methode#waarom-een-obeya).

::: nieuw 2026-12-07
# Voor wie

Deze pagina is voor de **beheerder**: wie voor een team een eigen bord opzet, in een eigen organisatie op GitHub. De app zelf hoef je niet te installeren of te hosten; je regelt alleen de opslag en wie erbij mag. Teamleden volgen daarna [Aan de slag](pagina:aan-de-slag). Reken op een half uur.

# Stap 1: een organisatie op GitHub

1. Maak een account op [github.com/signup](https://github.com/signup) en zet tweestapsverificatie aan, als je dat nog niet had.
2. Maak een organisatie: **+** rechtsboven → **New organization** → het gratis plan. Geef hem bijvoorbeeld de naam van je team of afdeling.
3. Zet bij *Settings → Authentication security* tweestapsverificatie verplicht, en zet bij *Settings → Member privileges* het maken van repositories uit.
4. Werken er meer teams in dezelfde organisatie, zet dan bij *Member privileges* de **Base permissions** op **No permission**. Dan ziet elk team alleen het eigen bord.

# Stap 2: het bord maken met het sjabloon

1. Open het sjabloon: [github.com/ObeyaApp/obeya-data-sjabloon](https://github.com/ObeyaApp/obeya-data-sjabloon).
2. Klik **Use this template** → **Create a new repository**.
3. Kies bij **Owner** je organisatie en noem het repo **obeya-data-** met de naam van je team erachter, bijvoorbeeld *obeya-data-teamnaam*. Met die vaste naamgeving herken je de borden van alle teams.
4. Kies **Private**. Anders kan iedereen het bord van je team lezen.
5. Klik **Create repository**. Dit is het *data-repo*: het bord staat erin, nog leeg.

# Stap 3: toegang en sleutels

1. Maak bij *Teams* → **New team** een hoofdteam voor je team, bijvoorbeeld *Team A*. Maak daaronder (kies bij *Parent team* het hoofdteam) twee subteams, allebei zichtbaar (*Visible*):
   - een voor alle leden, bijvoorbeeld *A leden*. Geef dit team bij *Repositories* het recht **Write** op het data-repo;
   - een voor wie in het overleg wijzigingen mag bevestigen, met **bevestig** in de naam, bijvoorbeeld *A bevestigers*.

   Teamnamen zijn uniek in een organisatie. Zet je later een tweede team op, geef de subteams dan een eigen naam, zoals *B leden* en *B bevestigers*.
2. Sta bij *Settings → Personal access tokens → Settings* fine-grained tokens toe. Kies daar ook of je nieuwe sleutels eerst zelf goedkeurt (*Require administrator approval*, standaard aan). Met goedkeuren zie je elke nieuwe sleutel voordat hij werkt. Zonder goedkeuren werkt een sleutel meteen, en bepaalt het lidmaatschap van het ledenteam waar hij bij kan. Je eigen sleutel als eigenaar van de organisatie hoeft nooit goedgekeurd te worden.
3. Maak je eigen sleutel zoals in [Aan de slag, stap 3](pagina:aan-de-slag#stap-3-een-eigen-sleutel-maken): je organisatie als *Resource owner* en alleen het data-repo uit stap 2. Geef ook het recht *Members* (Read-only): daarmee leest de app de teams (zie stap 4).

# Stap 4: verbinden en inrichten

1. Klik in de app op **Alleen in deze browser** (de doorgestreepte wolk) en dan op **Verbinden met team**.
2. Staat bij **Bord** al een ander adres, kies dan **Ander bord**. Vul bij **Eigenaar** je organisatie in (niet je eigen naam) en bij **Repo** de naam van het data-repo. Plak je sleutel, klik **Opslaan & testen** en daarna **Ophalen van team**. Daarna staat het adres vast in beeld, zodat niemand het per ongeluk wijzigt.
3. Vul bij [Instellingen](pagina:instellingen) → **Bord** de naam van het bord en de visie in, bij **Rollen** de rollen en bij **Eigenaren** de mensen van het team.
4. Kies bij **Rollen** onder **Wie mag bevestigen** het hoofdteam uit stap 3. De app zoekt daaronder het subteam met *bevestig* in de naam; alleen wie daarin zit, mag bevestigen, en niemand kan zich in de app als bevestiger voordoen. Kies een kleine groep: wie mag bevestigen, mag ook de instellingen van het bord wijzigen, net als jij als beheerder (beheerrechten op het data-repo). Teamleden hebben in hun sleutel het recht *Members* (Read-only) nodig.

   Zonder GitHub-team (of met een bord op een persoonlijk account) regel je het bij **Rollen** met de vinkjes **mag bevestigen**. Dat is een afspraak, geen controle.
5. Zet de eerste thema's op het [Bord](pagina:bord) met **+ Thema** en klik **Delen met team**.

Heb je al een bord als export uit de app, kies dan na stap 2 bij *Instellingen → Data* **Importeren**, en daarna **Delen met team**.

# Stap 5: het team uitnodigen

Per collega:

1. Vraag de gebruikersnaam op GitHub.
2. Nodig uit via je organisatie → *People* → **Invite member**, met de rol **Member**.
3. Zet de persoon in het subteam voor de leden uit stap 3, en wie mag bevestigen ook in het subteam met *bevestig* in de naam.
4. Keurt je organisatie sleutels eerst goed (stap 3), keur de sleutel dan goed zodra het verzoek binnenkomt: *Settings → Personal access tokens → Pending requests*. GitHub stuurt je daarover ook een dagelijkse e-mail. Staat goedkeuren uit, dan sla je deze stap over.
5. Vul bij **Eigenaren** de GitHub-login van de persoon in.
6. Stuur de e-mail uit *Instellingen → Team en opslag* → **Teamleden uitnodigen** (alleen de beheerder ziet hem). Daarin staan de link naar het bord en de instellingen voor de sleutel al ingevuld, met jullie organisatie en data-repo. Kopieer de tekst en plak hem in een nieuwe e-mail: in Outlook en Gmail komt hij opgemaakt mee, met het Obeya-logo bovenaan en klikbare links. Wie de link opent, krijgt het adres van het bord ingevuld en plakt alleen de eigen sleutel. Deel je de link in Teams of een chat, dan verschijnt er een kaartje met het Obeya-logo; de naam van jullie bord staat daar niet op. [Aan de slag](pagina:aan-de-slag) toont dezelfde namen zodra iemand verbonden is.

Als beheerder zie je bij *Team en opslag* ook een **checklist**: wat de app zelf kan nagaan staat op *Klaar* of *Nog doen*, en wat alleen op GitHub te zien is (teams, uitnodigingen, de instellingen voor sleutels) op *Zelf nagaan*, met een link naar de juiste pagina. Staat het bord op een persoonlijk account, dan waarschuwt de checklist: daar kunnen collega's met een eigen sleutel niet bij. Met een GitHub-team bij het bord gaat de checklist ook na of het ledenteam schrijfrecht (*Write*) heeft op het data-repo.

Feedback uit de app komt als issue in het data-repo, met een label met de naam van het bord. Als beheerder zie je bij *Team en opslag* een link naar de feedback van alle borden in je organisatie, in één lijst.

# Een nieuw lid kan geen sleutel maken

GitHub toont bij het maken van een sleutel alleen organisaties waar je lid van bent, en alleen repo's waar je bij kunt. Loop dan na:

1. **Lid van de organisatie?** Bij *People* → *Invitations* zie je of de uitnodiging nog openstaat. Eist de organisatie tweestapsverificatie (*Settings* → *Authentication security*), dan kan iemand zonder 2FA de uitnodiging niet accepteren: laat het lid eerst 2FA aanzetten ([Aan de slag, stap 1](pagina:aan-de-slag#stap-1-een-github-account)) en de uitnodiging opnieuw openen.
2. **Sleutels toegestaan?** Bij *Settings* → *Personal access tokens* → *Settings* moet *Allow access via fine-grained personal access tokens* aan staan.
3. **In het ledenteam, en heeft dat team Write op het data-repo?** De checklist bij *Team en opslag* zegt het; anders bij *Teams* → het ledenteam → *Repositories*.
4. **Sleutel te vroeg gemaakt?** Maakte het lid de sleutel voordat 1 tot 3 klopten, dan staat het data-repo er niet in. Pas de sleutel op GitHub aan (*Repository access*) of maak een nieuwe.
5. **Goedgekeurd?** Alleen als je organisatie sleutels eerst goedkeurt: keur de sleutel goed bij *Settings* → *Personal access tokens* → *Pending requests*.

# Iemand vertrekt

Haal de persoon weg uit de organisatie. De sleutel werkt dan meteen niet meer. Wat die persoon eerder op het bord heeft gezet, blijft staan.
:::
