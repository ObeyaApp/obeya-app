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
3. Kies bij **Owner** je organisatie en geef een naam, bijvoorbeeld *obeya-teamnaam*.
4. Kies **Private**. Anders kan iedereen het bord van je team lezen.
5. Klik **Create repository**. Dit is het *data-repo*: het bord staat erin, nog leeg.

# Stap 3: toegang en sleutels

1. Maak een team voor de leden: *Teams* → **New team**, bijvoorbeeld *obeya-teamnaam*. Geef het team bij *Repositories* het recht **Write** op het data-repo.
2. Sta bij *Settings → Personal access tokens* fine-grained tokens toe, en kies of je ze eerst zelf goedkeurt. Dat raden we aan.
3. Maak je eigen sleutel zoals in [Aan de slag, stap 3](pagina:aan-de-slag#stap-3-een-eigen-sleutel-maken): je organisatie als *Resource owner* en alleen het data-repo uit stap 2. Het recht *Members* heb je bij een eigen bord niet nodig.

# Stap 4: verbinden en inrichten

1. Klik in de app op **Alleen in deze browser** (de doorgestreepte wolk) en dan op **Verbinden met team**.
2. Vul bij **Eigenaar** je organisatie in en bij **Repo** de naam van het data-repo. Staat er al een ander adres, vervang het dan. Plak je sleutel, klik **Opslaan & testen** en daarna **Ophalen van team**.
3. Vul bij [Instellingen](pagina:instellingen) → **Bord** de naam van het bord en de visie in, bij **Rollen** de rollen en bij **Eigenaren** de mensen van het team.
4. Wie in het overleg wijzigingen mag bevestigen, regel je bij **Rollen** met **mag bevestigen**. Kies een kleine groep: wie mag bevestigen, mag ook de instellingen van het bord wijzigen, net als jij als beheerder (beheerrechten op het data-repo).
5. Zet de eerste thema's op het [Bord](pagina:bord) met **+ Thema** en klik **Delen met team**.

Heb je al een bord als export uit de app, kies dan na stap 2 bij *Instellingen → Data* **Importeren**, en daarna **Delen met team**.

# Stap 5: het team uitnodigen

Per collega:

1. Vraag de gebruikersnaam op GitHub.
2. Nodig uit via je organisatie → *People* → **Invite member**, met de rol **Member**.
3. Zet de persoon in het team uit stap 3.
4. Keur de sleutel goed zodra het verzoek binnenkomt: *Settings → Personal access tokens → Pending requests*.
5. Vul bij **Eigenaren** de GitHub-login van de persoon in.
6. Stuur de link naar [Aan de slag](pagina:aan-de-slag), met de naam van je organisatie en van het data-repo: die vullen teamleden in bij het verbinden.

# Iemand vertrekt

Haal de persoon weg uit de organisatie. De sleutel werkt dan meteen niet meer. Wat die persoon eerder op het bord heeft gezet, blijft staan.
:::
