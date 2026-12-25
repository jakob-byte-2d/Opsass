# Opsass

Mobilspill om navigering. Les `DESIGN.md` før du endrer hvordan spillet fungerer.

## Arbeidsmåte

- Svar på norsk. Dokumentasjon, kommentarer og tekst i spillet er på norsk (bokmål). Navn i koden er på engelsk.
- Bygg små, spillbare steg, og ikke utover milepælen som står i `DESIGN.md`.
- Oppdater `DESIGN.md` i samme endring når et designvalg tas. Hold det Jakob har bestemt adskilt fra forslag.
- Ingen kamp og ingen byer.
- Temaet er ikke valgt. Bruk nøytrale navn i koden: `vessel`, `depot`, `signal`, `bearing`.
- Bruk egne navn, egen grafikk og egen verden. Ikke hent noe fra HighFleet.

## Kommandoer

- `npm run dev` starter utviklingsserveren, også synlig på lokalnettet.
- `npm test` kjører testene.
- `npm run typecheck` sjekker typene, med simuleringen for seg.
- `npm run build` sjekker typene og bygger PWA-en til `dist/`.

## Struktur

- `src/sim/` er spillreglene. Mappen har egen `tsconfig.json` uten DOM, så typesjekken feiler hvis den rører nettleseren. Den skal heller aldri importere fra `src/view/`, lese klokka eller bruke `Math.random`.
- `src/view/` tegner kartet og panelene og tar imot touch. Den endrer spillet bare gjennom funksjonene i `src/sim/vessel.ts`.
- `src/main.ts` kobler dem sammen og styrer tiden.
- `tests/` har testene av simuleringen.

## Regler for koden

- Tilstanden i simuleringen er rene data som kan lagres som JSON. Samme ordrer til samme tid skal gi samme reise.
- Simuleringen går i faste steg på ett sekund. Bildefrekvensen skal ikke påvirke resultatet.
- Skill mellom det spilleren har bestemt (`orderedCourse`, `orderedSpeed`) og det skipet gjør (`heading`, `speed`).
- Kurs er grader med klokka fra nord, fart er knop, og avstand er nautiske mil.
- Kursstripa beregnes med de samme reglene som flytter skipet (`predictTrack`), så den aldri viser noe annet enn det som skjer.
- Tall som styrer hvordan skipet oppfører seg, hører hjemme i `src/sim/config.ts`. Kjør testene etter endringer der, og oppdater tallene i `DESIGN.md`.
- Prøv endringer i en stående mobilskjerm. Knapper skal være minst 44 px høye.
