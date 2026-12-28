# Opsass

Mobilspill om å navigere og kjempe med luftskip. Les `DESIGN.md` før du endrer hvordan spillet fungerer.

## Arbeidsmåte

- Svar på norsk. Dokumentasjon og kommentarer er på norsk (bokmål). All tekst i spillet og navn i koden er på engelsk.
- Bygg små, spillbare steg, og ikke utover steget som er godkjent i `DESIGN.md`.
- Oppdater `DESIGN.md` i samme endring når et designvalg tas. Hold det Jakob har bestemt adskilt fra forslag.
- Spillet foregår i luften og skal ha kamp. Landskapet er ruinene av en by som jungelen har overtatt. Ingen bor der, og den gjør ikke noe i spillet.
- Temaet er jungel som har overtatt byen, i gammeldags militær stil. Navn er ikke valgt. Bruk nøytrale navn i koden: `vessel`, `stranger`, `depot`, `echo`, `bearing`.
- Bruk egne navn, egen grafikk og egen verden. Funksjonene kan ligne på HighFleet, men ikke hent navn, tekst eller grafikk derfra.

## Kommandoer

- `npm run dev` starter utviklingsserveren, også synlig på lokalnettet.
- `npm test` kjører testene.
- `npm run typecheck` sjekker typene, med simuleringen for seg.
- `npm run build` sjekker typene og bygger PWA-en til `dist/`.

`?seed=123` i adressen gir samme kart hver gang.

## Struktur

- `src/sim/` er spillreglene. Mappen har egen `tsconfig.json` uten DOM, så typesjekken feiler hvis den rører nettleseren. Den skal heller aldri importere fra `src/view/`, lese klokka eller bruke `Math.random`.
- `src/view/` tegner kartet og panelene og tar imot touch. Den endrer spillet bare gjennom funksjonene i `src/sim/`.
- `src/main.ts` kobler dem sammen og styrer tiden.
- `tests/` har testene av simuleringen.

## Regler for koden

- Tilstanden i simuleringen er rene data som kan lagres som JSON. Tilfeldighet går gjennom `random.ts`, så samme frø og samme ordrer til samme tid gir samme spill.
- Spillet lagres automatisk (`src/sim/save.ts`, `src/view/store.ts`). Øk `VERSION` når en endring gjør at et påbegynt spill ikke kan fortsette, for eksempel nye felter i `threats` eller `echoes`.
- Simuleringen går i faste steg på ett sekund. Bildefrekvensen skal ikke påvirke resultatet.
- Skill mellom det spilleren har bestemt (`orderedCourse`, `orderedSpeed`) og det skipet gjør (`heading`, `speed`).
- Kurs er grader med klokka fra nord, fart er knop, og avstand er nautiske mil.
- Kursstripa beregnes med de samme reglene som flytter skipet (`predictTrack`), så den aldri viser noe annet enn det som skjer.
- Kartet er verden sett ovenfra: landskap, kolonner og rader, spillerens egne markeringer (`world.marks`), det spilleren kan se (`sights()`), kjente radarstasjoner med dekning og ekko (`drawStation.ts`), basen, søkeområdet og soldaten (`drawMission.ts`), egne missiler og droner, og kursstripa. Siktet til et verktøy og det instrumentet måler, tegnes på kartet bare mens fanen det hører til er åpen (`toolsIn`, `drawTools`). Panelene nederst er bare kontroller. Fanene er Sensorer, Radio og Våpen, panelene skal være like høye, og alle verktøyene i en fane ligger framme samtidig, i hver sin rad uten underfaner. Topplinja er bare for beskjeder: siste radiomelding (`RadioPanel`) og varsler (`Hud.announce`). Kartet har ingen beskjeder, og status om skipet står i panelet. Gradeskiva over fanene (`CourseTape`) er eneste måte å stille retninger på, velger avstanden for missil og drone med drag opp og ned (`distance` i `STEERING`), og er alltid synlig sammen med fartsspaken nede til høyre (`SpeedLever`). Kontrollene skal være så analoge som mulig: `RollingScale`, `Gauge`, vippebrytere (`.rocker`) og skalaer langs skyverne.
- Retningen til radarsektor, infrarødt, missiler og droner lagres som vinkel fra baugen (`offset`) og leses med `courseAt`. Nye verktøy med retning legges i `STEERING` og `TAB_TOOLS` i `src/view/tools.ts` og får en «Dial»-knapp (`data-couple`). Når den lyser (`hud.coupled`), stiller gradeskiva verktøyet i stedet for skipet. Navn og farge i `STEERING` vises på skiva.
- Systemene låses opp på depotene (`src/sim/upgrades.ts`). Simuleringen sjekker selv `has(world, …)`, og en rad i panelet låses med `data-system`.
- Fienden snakker gjennom `say()` i `src/sim/codes.ts`, som bare vet hva meldingen handler om. Ordene står i `src/view/radio/lines.json`. Endres de, lages talen på nytt med `tools/make-voices.py`.
- `world.strangers` har flere skip. Bruk `afloat(world)` for dem som ikke er ødelagt.
- Fiendens posisjon skal bare komme fra radar, radio, infrarødt, lytting og droner. Kartet og varslene skal ikke røpe den ellers.
- Et trykk på kartet setter eller velger en markering, og ikke noe annet. Spillet setter aldri markeringer selv.
- Visningen henter det spilleren vet fra `depots`, `knownStations()`, `sights()`, `echoes`, `radio.log`, `heatSources()`, `knownThreats()`, `knownSoldier()`, `interceptLog()` og `bearings`. Den skal aldri vise noe fra `stations`, `strangers`, `coded`, `threats` eller `mission.soldier` som spilleren ikke har oppdaget.
- Landskapet er et svart-hvitt flyfoto: `city.ts` regner ut hva som står hvor, `photo.ts` tegner det, og `terrain.ts` lager flisene litt om gangen, så spillet ikke hakker. Basen, depotene og kjente stasjoner tegnes oppå flisene av `facility.ts`, aldri i dem, så bildet ikke røper skjulte stasjoner. `drawVeil.ts` demper alt utenfor synsvidden, under instrumentene. Bakken skal være grå, så bare instrumenter, tegn og skip har farge. Skrift på lerretene bruker `FONT` i `palette.ts`, lys med mørk kant. Tegnene og navnene på stedene er fettblyant og tegnes av `pencil.ts` med `HAND_FONT`. Tegnene i panelet er `<symbol>` i `index.html`.
- Tall som styrer balansen, hører hjemme i `src/sim/config.ts`. Kjør testene etter endringer der, og oppdater tallene i `DESIGN.md`.
- Prøv endringer i en stående mobilskjerm. Knapper skal være minst 44 px høye.
