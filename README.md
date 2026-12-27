# Opsass

Mobilspill om å finne en savnet soldat med et luftskip, og få soldaten hjem til basen. Du starter med bare en radio, og henter sensorer, våpen og skrog på depotene du velger å fly innom. Et fremmed skip vokter området, og du kan lytte på radioen til fienden. Teksten i spillet er på engelsk.

```sh
npm install
npm run dev      # åpne adressen på mobilen, på samme nett
npm test
npm run build
```

Talen på radioen er laget på forhånd med `tools/make-voices.py`. Endres replikkene i `src/view/radio/lines.json`, må den kjøres på nytt.

Designvalgene står i [DESIGN.md](DESIGN.md), og arbeidsreglene i [CLAUDE.md](CLAUDE.md).
