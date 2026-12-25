# Design

Dette dokumentet samler det vi har bestemt. Når vi tar et nytt designvalg, oppdateres det i samme endring som koden.

## Ideen

Et mobilspill om å navigere med skip, og senere kanskje en flåte. Systemene er inspirert av HighFleet, men navn, grafikk og verden er våre egne.

## Bestemt av Jakob

- Spillet handler bare om navigering. Det har ingen kampdel.
- Først utvikles bare selve navigeringen: retning og hastighet.
- Spilleren velger kurs slik man gjør på et skip, ikke ved å peke ut et mål på kartet.
- Kursen vises som en stripe på kartet.
- Det finnes ingen byer. Kartet starter tomt, og spilleren skal etter hvert finne depoter og lignende ved å fange opp signaler underveis.
- Temaet er ikke valgt. Koden bruker derfor nøytrale navn som `vessel`, `depot`, `signal` og `bearing`.
- Mobil kommer først, med stående format og touch.
- Spillet lages i TypeScript og Vite, som PWA.
- Simuleringen holdes adskilt fra grafikken og testes.
- Vi bygger i små, spillbare steg og ikke utover milepælen.

## Nå: kurs og fart

Ett skip på et åpent, tomt sjøkart. Spilleren gir skipet en kurs og en fart, og skipet bruker tid på å følge ordren. Det er ikke mulig å vinne eller tape ennå.

### Forslag som er bygget inn

Dette er valgt av Claude for å få steget spillbart. Alt kan endres.

| Valg | Hvorfor |
| --- | --- |
| Kursen velges ved å dra i et kompass, med −1 og +1 for finjustering | Raskt med tommelen, men likevel nøyaktig |
| Farten har fire trinn: stopp, sakte (6), halv (13) og full (20 knop) | Ligner en maskintelegraf og er lett å treffe |
| Skipet svinger og endrer fart gradvis | Det skal kjennes som et skip, og spilleren må tenke litt fram |
| Uten fart svinger ikke skipet | Roret virker bare når skipet beveger seg |
| Stripa viser den faktiske veien, også svingen | Spilleren ser hvor skipet kommer til å gå |
| Stripa har et merke for hvert tiende minutt | Avstanden mellom merkene viser farten |
| Stripa er stiplet når farten er satt til stopp | Kursen er valgt, men skipet skal ingen steder |
| En tynn, prikket linje bak skipet viser hvor det har vært | Gjør svinger og kursvalg synlige |
| Avstand er i nautiske mil og fart i knop | Slik det er på sjøen |
| Kartet har ingen kant og følger skipet | Det er ikke noe å støte på ennå |

### Tallene

Tallene for skipet ligger i `src/sim/config.ts`.

- Fra stopp til full fart tar det omtrent tre minutter i spillet.
- Ved full fart svinger skipet opptil 42° i minuttet. Svinghastigheten synker med farten, så svingen blir omtrent like vid uansett fart.
- Ved 1× går det 30 sekunder i spillet per sekund på klokka, og ved 4× går det to minutter.

## Lagt til side

Første utgave av milepæl 1 hadde tre skjulte depoter, drivstoff og peilelinjer. De er tatt ut mens vi utvikler styringen. Koden ligger i commit `d84c3b4` i PR 1. Den må tilpasses kurs og fart når den hentes fram.

Det vi lærte: å krysse peilinger vant 94 % av 200 kart, mens å bare følge siste signal vant 92 %. Krysspeiling må lønne seg mer hvis den skal være kjernen i spillet.

## Utseende

Sjøkart i hvitt med mørk petroleumsfarge rundt. Gult viser det som er valgt, og magenta er kursen, både på kartet og i kompasset. Skriften er B612, som er laget for instrumentpaneler.

## Åpne spørsmål

- Hvilket tema skal spillet ha?
- Hvor tregt skal skipet svare på ny kurs og fart?
- Skal skipet kunne gå bakover?

## Ikke bygget ennå

Lagring, lyd, flere skip, vær, strøm og terreng er ikke med. Lukkes appen, starter skipet på nytt.
