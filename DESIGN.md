# Design

Dette dokumentet samler det vi har bestemt. Når vi tar et nytt designvalg, oppdateres det i samme endring som koden.

## Ideen

Et mobilspill om å navigere og kjempe med luftskip, og senere kanskje en flåte. Systemene er inspirert av HighFleet, men navn, grafikk og verden er våre egne.

## Bestemt av Jakob

- Spillet foregår i luften.
- Spillet skal ha kamp. Dette erstatter det første valget om et spill uten kampdel. Kampen er ikke bygget ennå.
- Systemene ligger i faner mellom kartet og panelet under, og får samme funksjoner som i HighFleet. Infrarødt brukes, ikke sonar.
- Spilleren velger kurs slik man gjør på et skip, ikke ved å peke ut et mål på kartet.
- Kursen vises som en stripe på kartet.
- Det finnes ingen byer. Kartet starter tomt, og spilleren skal etter hvert finne depoter og lignende ved å fange opp signaler underveis.
- Navn, grafikk og verden er våre egne, og navnene er ikke valgt ennå. Koden bruker derfor nøytrale navn som `vessel`, `depot`, `signal` og `bearing`.
- Mobil kommer først, med stående format og touch.
- Spillet lages i TypeScript og Vite, som PWA.
- Simuleringen holdes adskilt fra grafikken og testes.
- Vi bygger i små, spillbare steg og ikke utover milepælen.

## Fanene

Kartet, tiden og statusen øverst er alltid synlige. Fanen bytter bare ut panelet under kartet. Vi bygger én fane om gangen.

| Fane | Hva den gjør | Status |
| --- | --- | --- |
| Styring | Kurs og fart | Bygget |
| Radar | Ser langt, men avslører hvor skipet er mens den er på | Bygget, men ingen kan høre den ennå |
| Lytting | Fanger opp andres radar og gir retning, ikke avstand | Planlagt |
| Radio | Søk på frekvenser etter meldinger som gir spor til depoter | Planlagt |
| Infrarødt | Passivt søk på kort hold, som ikke avslører skipet | Planlagt |
| Missiler | Kamp på avstand | Planlagt |

## Nå: styring og radar

Ett luftskip på et åpent, tomt kart med tre skjulte depoter. Spilleren velger kurs og fart, leter med radaren og flyr bort til kontaktene. Når alle tre er funnet, kan spilleren starte på et nytt kart. Det er ikke mulig å tape ennå.

### Forslag som er bygget inn

Dette er valgt av Claude for å få steget spillbart. Alt kan endres.

| Valg | Hvorfor |
| --- | --- |
| Kursen velges ved å dra i et kompass, med −1 og +1 for finjustering | Raskt med tommelen, men likevel nøyaktig |
| Farten har fire trinn: stopp, sakte (6), halv (13) og full (20 knop) | Ligner en maskintelegraf og er lett å treffe |
| Skipet svinger og endrer fart gradvis | Det skal kjennes tungt som et skip, og spilleren må tenke litt fram |
| Uten fart svinger ikke skipet | Styringen virker bare når skipet beveger seg |
| Stripa viser den faktiske veien, også svingen | Spilleren ser hvor skipet kommer til å gå |
| Stripa har et merke for hvert tiende minutt | Avstanden mellom merkene viser farten |
| Stripa er stiplet når farten er satt til stopp | Kursen er valgt, men skipet skal ingen steder |
| En tynn, prikket linje bak skipet viser hvor det har vært | Gjør svinger og kursvalg synlige |
| Avstand er i nautiske mil og fart i knop | Brukes både til sjøs og i luften |
| Kartet har ingen kant og følger skipet | Det er ikke noe å støte på ennå |
| Radaren er av fra start og slås på av spilleren | Å slå den på skal bli et valg med risiko |
| Strålen går rundt, og et ekko kommer først når den treffer | Bildet er litt gammelt, og kontakten må følges med på |
| En kontakt er bare «K1» til skipet er nær nok til å se den | Senere kan en kontakt være noe annet enn et depot |
| Lista gir retning og avstand, men setter ikke kursen | Spilleren styrer selv |
| En prikket ring viser hvor langt unna radaren kan høres | Gjør risikoen synlig før den får følger |
| En lampe i fanen lyser når radaren er på | Den skal ikke bli glemt når en annen fane vises |

### Tallene

Tallene ligger i `src/sim/config.ts`.

- Fra stopp til full fart tar det omtrent tre minutter i spillet.
- Ved full fart svinger skipet opptil 42° i minuttet. Svinghastigheten synker med farten, så svingen blir omtrent like vid uansett fart.
- Ved 1× går det 30 sekunder i spillet per sekund på klokka, og ved 4× går det to minutter.
- Radaren ser 12 nm og kan høres på 24 nm. En runde tar to minutter i spillet.
- Hvert depot ligger 14 til 20 nm fra det forrige, og alle ligger utenfor radaren fra start.
- Skipet ser hva en kontakt er på 1 nm.

## Lagt til side

Første utgave hadde også drivstoff og peilelinjer. Koden ligger i commit `d84c3b4` i PR 1. Peilelinjene kommer tilbake med fanen Lytting.

Det vi lærte: å krysse peilinger vant 94 % av 200 kart, mens å bare følge siste signal vant 92 %. Krysspeiling må lønne seg mer hvis den skal være kjernen i spillet.

## Utseende

Kart i hvitt med mørk petroleumsfarge rundt. Gult viser det som er valgt, og magenta er kursen, både på kartet og i panelene. Radaren har mørk oker på kartet og gult i radarbildet. Skriften er B612, som er laget for instrumentpaneler.

## Åpne spørsmål

- Hvor fort skal et luftskip gå? 20 knop er arvet fra steget da det var et skip på sjøen.
- Hvem kan høre radaren, og hva gjør de da?
- Hva får spilleren på et depot?
- Hvor tregt skal skipet svare på ny kurs og fart?
- Skal skipet kunne gå bakover?

## Ikke bygget ennå

Kamp, fiender, lagring, lyd, flere skip, vær og terreng er ikke med. Lukkes appen, starter skipet på nytt.
