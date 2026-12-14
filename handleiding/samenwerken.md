---
titel: Samenwerken met het team
groep: Overleg en delen
volgorde: 3
---
**Waarom:** een Obeya werkt alleen als iedereen naar hetzelfde, actuele bord kijkt. Zie [Valkuilen](pagina:obeya-methode#valkuilen).

# Verbinden

Het bord van het team staat in een privé data-repo op GitHub. Verbinden doe je eenmalig per browser, in *Instellingen → Team en opslag*, met een persoonlijk token. Hoe je een account en een token regelt en verbindt, staat stap voor stap in [Aan de slag](pagina:aan-de-slag). Het token blijft in jouw browser.

# Ophalen en delen

::: gewijzigd 2026-12-05
De chip rechts in de hoofdbalk laat zien hoe je bord ervoor staat, met een wolk: alleen in deze browser (doorgestreept), nog niet opgehaald, gedeeld, niet gedeeld (pijl omhoog), bezig of mislukt. Op de telefoon staat alleen de wolk. Klik erop voor details.
:::

- **Ophalen van team** haalt de laatste versie van het team op.
- **Delen met team** zet jouw wijzigingen in het data-repo.

::: vervallen 2026-12-08
Je ziet de wijzigingen van een ander pas als je ophaalt of deelt, niet terwijl die typt.
:::

::: nieuw 2026-12-08
**Vanzelf ophalen.** Zolang de app in beeld is, kijkt hij elke 30 seconden of het team iets heeft gedeeld, en haalt dat dan vanzelf op. Jouw wijzigingen die nog niet gedeeld zijn, blijven staan; de melding zegt hoeveel wijzigingen van het team erbij kwamen. Wat jij doet, gaat naar het team als je **Delen met team** kiest, of vanzelf als je dat hebt aangezet (zie hieronder).

Heb je een venster open, ben je aan het typen of sleep je een briefje, dan wacht de app: de wolk zegt dan **Nieuwe versie van het team**. Zodra je klaar bent, haalt hij het alsnog op. Botst een wijziging van het team met die van jou, dan haalt hij niets vanzelf op: kies zelf **Ophalen van team**, dan vraagt een keuzescherm welke versie blijft (zie [Samenvoegen](pagina:samenwerken#samenvoegen)).

Na ophalen (vanzelf of zelf) kun je met ongedaan maken niet terug naar daarvoor. Zo draai je nooit per ongeluk het werk van een collega terug.

Vanzelf ophalen staat aan; zet het uit bij [Instellingen → Team en opslag](pagina:instellingen) als je dat liever niet hebt. Dat geldt alleen voor deze browser. Weigert GitHub je sleutel, dan stopt het vanzelf ophalen tot **Ophalen van team** weer lukt.
:::

::: nieuw 2026-12-14
**Vanzelf delen.** Wil je niet steeds zelf aan **Delen met team** denken, zet dan bij [Instellingen → Team en opslag](pagina:instellingen) **Mijn wijzigingen vanzelf delen** aan. Het staat standaard uit en geldt alleen voor deze browser.

- De app deelt pas als je een minuut niets veranderde, en niet terwijl je typt, iets openhebt, sleept of de beoordelingsronde loopt. Zo gaat er geen half werk naar het team.
- De omschrijving in de geschiedenis van het team maakt de app zelf uit wat je deed, bijvoorbeeld "Automatisch gedeeld: status aangepast; notitie toegevoegd". De wolk zegt **Automatisch gedeeld om 14:32**.
- Iets nieuws, verwijderd, verplaatst of uitgesteld komt, net als bij de knop, op de [Agenda](pagina:overleg#wijzigingen-bevestigen) bij **Te bevestigen**.
- Botst jouw wijziging met die van een collega, dan deelt de app niets en zegt de wolk **Automatisch delen wacht**. Kies dan zelf **Ophalen van team**; er springt nooit vanzelf een keuzescherm open.
- Weigert GitHub je sleutel, dan staat vanzelf delen stil tot je het vinkje uit- en weer aanzet.

**Delen met team** blijft er, voor als je zelf een omschrijving wilt meegeven of meteen wilt delen. Probeer je iets uit, zet vanzelf delen dan even uit, of werk op het [oefenbord](pagina:rondleiding): wat gedeeld is, ziet het hele team.
:::

# Een link delen

::: nieuw 2026-11-11
Het adres in de browser zegt welk scherm open is: bijvoorbeeld `#/agenda`, `#/stukken/2026-11-11-doeltitels` of `#/hulp/agenda`. Daardoor werken de knoppen **Vorige** en **Volgende** van de browser, en kun je een adres delen: wie het opent, komt op hetzelfde scherm.

Dat werkt alleen als de ander de app op hetzelfde adres opent. Een adres dat begint met `file:///Users/…` wijst naar jouw eigen computer; deel dan alleen het deel vanaf `#`, en laat de ander dat achter zijn eigen adres van de app plakken. Een stuk zie je alleen als je met het team verbonden bent (zie [Verbinden](pagina:samenwerken#verbinden)). Een open detailscherm staat nog niet in het adres.
:::

# Samenvoegen

Heeft een collega intussen ook gedeeld, dan voegt de app beide versies samen, per item en per veld. Alleen als jullie allebei hetzelfde veld anders hebben aangepast, vraagt een keuzescherm welke versie blijft.

# Nieuwere versie van de app

Is er met een nieuwere versie van de app aan het bord gewerkt, dan zegt de app dat. Herlaad de pagina om de nieuwste versie te krijgen.

::: nieuw 2026-12-01
Na een update staat **Nieuw** naast het versienummer linksboven. Klik erop om te zien wat er veranderd is; daarna verdwijnt het label. Dat geldt per browser.
:::

::: nieuw 2026-12-01
# Feedback geven

Zie je iets dat beter kan, werkt iets niet, of heb je een idee voor de app? Klik op **Feedback** rechtsboven (op de telefoon in het menu **≡**).

- Kies de soort (idee, iets werkt niet, opmerking) en schrijf in een paar zinnen wat je kwijt wilt.
- Terwijl je typt, zie je eronder feedback die erop lijkt; klik een melding open om de tekst te lezen. Onder **Alle feedback** staat alles wat er al is ingediend, nieuwste eerst. Staat jouw punt er al, dan hoef je het niet nog een keer in te dienen.
- De app zet erbij waar je was: het tabblad, de filters, het item dat je het laatst open had, de schermbreedte en de versie. Onder **Wat de app meestuurt** zie je precies wat. De naam van het item gaat alleen mee als je dat aanvinkt.
- **Versturen** maakt een issue in het data-repo van het team, met het label `feedback`. Feedback komt niet in de [inbox](pagina:agenda#de-inbox): het gaat over de app, niet over het werk op het bord.

Ben je niet met het team verbonden, dan opent **Verder op GitHub** een ingevuld issue op GitHub; daar klik je nog op *Submit*. In de kamermodus staat de knop er niet.
:::
