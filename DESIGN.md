# Design

Dette dokumentet samler det vi har bestemt. Når vi tar et nytt designvalg, oppdateres det i samme endring som koden.

## Ideen

Et mobilspill om å navigere med skip, og senere kanskje en flåte. Systemene er inspirert av HighFleet, men navn, grafikk og verden er våre egne.

## Bestemt av Jakob

- Spillet handler bare om navigering. Det har ingen kampdel.
- Det finnes ingen byer. Kartet starter tomt, og spilleren finner depoter og lignende ved å fange opp signaler underveis.
- Temaet er ikke valgt. Koden bruker derfor nøytrale navn som `vessel`, `depot`, `signal` og `bearing`.
- Mobil kommer først, med stående format og touch.
- Spillet lages i TypeScript og Vite, som PWA.
- Simuleringen holdes adskilt fra grafikken og testes.
- Vi bygger i små, spillbare steg og ikke utover milepælen.

## Milepæl 1

Ett skip, tre skjulte depoter, drivstoff og peilelinjer. Ingen fiender.

### Slik spilles det

1. Skipet starter sør på et tomt kart med full tank.
2. Depotene sender av og til. Er skipet innen hørevidde, får spilleren en peilelinje fra der skipet er.
3. Spilleren seiler på skrå av linjene, får nye peilinger og ser hvor linjer med samme bokstav krysser hverandre.
4. Når skipet kommer nær nok, blir depotet synlig, og tanken fylles.
5. Spillet er vunnet når alle tre er funnet, og tapt når tanken er tom.

### Forslag som er bygget inn

Dette er valgt av Claude for å få milepælen spillbar. Alt kan endres.

| Valg | Hvorfor |
| --- | --- |
| Spillet tegner linjene, men regner aldri ut krysset | Å tolke linjene er selve spillet |
| Hver peiling har en tilfeldig feil | Én linje er ikke nok, og feilen i km blir mindre når skipet er nærmere |
| Linja er like lang som hørevidden | Senderen må ligge et sted langs den |
| Å ligge stille koster litt drivstoff | Å vente på flere signaler er et valg, ikke gratis |
| Et funnet depot slutter å sende | Kartet blir ryddigere |
| Et funnet depot fyller tanken hver gang | Det gir en trygg base å vende tilbake til |
| Skipet har én fart | Holder drivstoffvalget enkelt i første steg |
| Tiden går av seg selv, med pause, 1× og 4× | Spilleren kan tenke i ro og hoppe over ventetid. Kurs kan settes under pause |
| Peilelinjer kan skjules per signal | Holder kartet lesbart på liten skjerm |

### Tallene

Alle tall som styrer balansen, ligger i `src/sim/config.ts`. De viktigste nå:

- Kartet er 600 × 800 km, og skipet går 30 km/t.
- Full tank rekker omtrent 390 km.
- Signaler høres på 320 km, med 3 til drøyt 5 timer mellom hver sending fra samme depot.
- Peilefeilen har et standardavvik på 4° og er aldri over 9°.
- Et depot oppdages på 15 km.
- Depotene legges som en kjede. Hvert av dem ligger 170 til 260 km fra det forrige, så det finnes alltid en vei gjennom kartet.

### Det vi vet om balansen

Testene lar to automatiske navigatører spille. De ser bare det spilleren ser. Da tallene ble satt, ga 200 kart dette:

- Å krysse peilinger og seile til krysset vant 94 %.
- Å bare følge siste signal vant 92 %.

Krysspeiling er altså nesten ikke bedre enn å følge siste linje. Det er greit for et første steg, men hvis krysspeiling skal være kjernen i spillet, må den lønne seg mer.

## Utseende

Sjøkart i hvitt med mørk petroleumsfarge rundt, gult på det som kan trykkes, og én sterk farge per signal. Hvert signal har også en bokstav, så fargen aldri er eneste kjennetegn. Skriften er B612, som er laget for instrumentpaneler.

## Åpne spørsmål

- Hvilket tema skal spillet ha?
- Hvordan skal krysspeiling lønne seg mer? Mulige grep er sjeldnere signaler, mindre tank eller depoter som slutter å sende.
- Skal et depot ha begrenset lager?

## Ikke bygget ennå

Lagring av et påbegynt spill, lyd, flere skip, ulik fart, vær og terreng er ikke med. Lukkes appen, starter et nytt kart.
