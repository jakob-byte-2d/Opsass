# Opsass

Mobilspill om å finne en savnet soldat med et luftskip, og få soldaten hjem til basen. Du har sensorer, våpen og droner om bord fra start, men ingen steder å fylle på. Tre fremmede skip vokter veien, og du kan lytte på radioen til fienden. Teksten i spillet er på engelsk.

```sh
npm install
npm run dev      # åpne adressen på mobilen, på samme nett
npm test
npm run build
```

Talen på radioen er laget på forhånd med `tools/make-voices.py`. Endres replikkene i `src/view/radio/lines.json`, må den kjøres på nytt.

Designvalgene står i [DESIGN.md](DESIGN.md), og arbeidsreglene i [CLAUDE.md](CLAUDE.md).
