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

`?seed=123` i adressen gir samme kart hver gang.

## Struktur

- `src/sim/` er spillreglene. Mappen har egen `tsconfig.json` uten DOM, så typesjekken feiler hvis den rører nettleseren. Den skal heller aldri importere fra `src/view/`, lese klokka eller bruke `Math.random`.
- `src/view/` tegner kartet og panelene og tar imot touch. Den endrer spillet bare gjennom funksjonene i `src/sim/advance.ts`.
- `src/main.ts` kobler dem sammen og styrer tiden.
- `tests/` har testene og to automatiske navigatører som måler balansen.

## Regler for koden

- `GameState` er rene data som kan lagres som JSON. Tilfeldighet går gjennom `random.ts` med tilstanden i `GameState`, så samme frø og samme valg gir samme spill.
- Simuleringen går i faste steg på ett minutt. Bildefrekvensen skal ikke påvirke resultatet.
- Tall som styrer balansen, hører hjemme i `src/sim/config.ts`. Kjør testene etter endringer der, og oppdater tallene i `DESIGN.md`.
- Vis aldri spilleren noe om depoter som ikke er funnet, utover peilingene.
- Prøv endringer i en stående mobilskjerm. Knapper skal være minst 44 px høye.
