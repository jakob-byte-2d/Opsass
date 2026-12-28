# Design

Dette dokumentet samler det vi har bestemt. Når vi tar et nytt designvalg, oppdateres det i samme endring som koden.

## Ideen

Et mobilspill om å navigere og kjempe med luftskip, og senere kanskje en flåte. Systemene er inspirert av HighFleet, men navn, grafikk og verden er våre egne.

## Bestemt av Jakob

- Oppdraget er å finne og plukke opp en savnet soldat og returnere til startbasen. Dette erstatter at kartet var vunnet når skipet nådde toppen.
- Turen går fra syd mot nord, innom depoter på veien som gjør skipet mer stridsdyktig. Depotene ligger på den første, sørlige halvdelen av kartet.
- Depotene er kjent fra før og gir forskjellige oppgraderinger, som missiler, droner og infrarødt. Dette erstatter det tomme kartet med skjulte depoter. Spilleren starter med Radio.
- Det er faste radarstasjoner på kartet, både allierte og fientlige. Spilleren ser radarbildet til de allierte. De fientlige er skjult til spilleren oppdager dem.
- Spilleren får nøkkelen til fiendens kode tidlig. Da kan meldingene om at fienden leter, finner og skyter, både leses og høres, og noen ganger oppgir de hvor de er. Radioen til fienden skal være tale på engelsk. Meldingene skal være korte og bare gjelde faktiske hendelser og observasjoner, uten humor. Dette erstatter at de gjerne kunne være uprofesjonelle og morsomme.
- Informasjon om hvor fienden er, kommer bare fra radarobservasjoner og radioen. Infrarødt, lytting og droner kan fortsatt vise fienden når spilleren bruker dem. Spillet røper den ikke på andre måter.
- Fienden røper aldri på rutinepatrulje hvor den er. Den oppgir ruta bare når den jakter, mister spilleren eller en stasjon ser spilleren. Før kom den første ruta alt rundt 40 sekunder etter nøkkelen ved 1×.
- Spilleren hører operasjonsfrekvensen og frekvensen til fienden samtidig.
- Historien lages uten språkmodell. Jakob har sagt ja til at stemmene er laget på forhånd med et KI-verktøy.
- All tekst i spillet er på engelsk. Dokumentasjon og kommentarer er fortsatt på norsk. Navnene i dette dokumentet er derfor de norske.
- Spillet lagres automatisk, så en påbegynt tur kan fortsette etter at appen er lukket. Detaljene er forslag.
- Spillet foregår i luften.
- Spillet skal ha kamp. Dette erstatter det første valget om et spill uten kampdel.
- Systemene ligger i faner mellom kartet og panelet under, og får samme funksjoner som i HighFleet. Infrarødt brukes, ikke sonar.
- Det er tre faner: Sensorer, Radio og Våpen. Radar, lytting og infrarødt ligger i Sensorer, og missiler, droner og kanoner i Våpen. Dette erstatter de tidligere fanene, og at radioen alltid er synlig i sin helhet.
- Fanen Styring er fjernet. Farten settes med en smal spak nede til høyre, i kanten av panelet, og er alltid tilgjengelig.
- Jamming er fjernet fra spillet.
- Det er ingen valg eller underfaner inni fanene. Alle verktøyene i en fane ligger framme samtidig, og alle vises på kartet samtidig, i hver sin farge. Dette erstatter valgene «Radar» / «Infrarødt» og «Missil» / «Drone». At «hver fane» betyr verktøyene som hører til fanen, sa Jakob ja til.
- Grensesnittet skal være så analogt som mulig.
- Den lange gradeskiva stiller retningen på alt: kurs, radarsektor, infrarødt, missil og drone. Den kobles til ett om gangen, og det skal være tydelig hvilket. Dette erstatter «Sikt» og regelen om å rette verktøy ved å trykke på kartet. De runde skivene i panelene er fjernet.
- Skiva velger også avstanden for missiler og droner, ved å dra oppover for lengre. At et drag låses til én retning, at avstanden står på skiva, og at de to skyverne derfor er fjernet, er Claudes tolkning.
- Trykk på kartet er bare for å markere, og markeringer kommer ikke av seg selv.
- Jakob sa ja til knappen «Skive» på hvert verktøy og «Kurs» ved skiva, navn og farge på skiva, at den går tilbake til kurs når fanen byttes, frekvenshjul uten hopp, vippebrytere med lampe, visere for skrog, fart og signal, og skala langs avstandsskyverne, som nå bare gjelder radaren. At viserne er rette og ikke runde, er Claudes valg, siden Jakob ville ha bort sirklene.
- Topplinja viser bare beskjeder, fra radioen og ellers i spillet. Skrog, tid og fart er flyttet ned i panelet, og kursen i grader er fjernet, siden den leses av gradeskiva.
- At topplinja også viser de to frekvensene og åpner Radio, at den erstatter radiolinja i panelet, og at menyknappen blir stående til høyre for den, er Claudes tolkning.
- Operasjonsfrekvensen er alltid oppgitt. Observasjonene av fienden derfra er fjernet.
- Egen side melder ikke lenger jevnlig hvor fienden er sett. Spilleren får bare beskjed når radar plukker opp et fiendtlig skip. At det gjelder både egen radar og de allierte stasjonene, og at fiendens egen radio blir som før, er Claudes tolkning.
- Fienden sender kryptert på en annen oppgitt frekvens. Spilleren får en nøkkel som gjør det mulig å lese signalene.
- Radioen skal ha en liten logg. Et missil vises med en rød pil ved skipet, pause vises tydelig, og både seier og tap har en sluttskjerm. Utformingen er forslag.
- Spillet har en menyknapp. Innholdet i menyen er forslag.
- Spilleren velger kurs slik man gjør på et skip, med gradeskiva.
- Hvert verktøy husker sin egen retning.
- Kartet skal ikke flytte seg når spilleren velger retning for droner eller missiler. At det gjelder infrarødt og radarsektoren også, er Claudes tolkning.
- En lang gradeskive ligger rett over fanene, i alle faner. Hvordan den ruller, er Claudes forslag.
- Panelet nederst er bare et kontrollpanel. Bildene fra radaren, infrarødt og lyttingen vises på kartet, men bare mens Sensorer er åpen.
- Dronene skal ha mye lengre rekkevidde enn de første 15 nm. Tallet, nå 120 nm, er forslag.
- Kursen vises som en svak stripe på kartet hele tiden.
- Kartet viser verden ovenfra med kolonner og rader. Ønsket om nesten ingen informasjon på kartet er erstattet av at instrumentene vises der.
- Spilleren skal kunne lage markeringer på kartet, for eksempel ut fra radaren eller det dronene oppdager. Formene og betjeningen er forslag.
- Mens et instrument stilles inn, vises siktet på kartet, så spilleren ser hvor det peker. Det blir stående som en svak indikasjon så lenge fanen er åpen.
- Radaren skal kjennes som en ekte radar, med stråle, ekko som falmer og sektor. Den skal ikke ha støy, for det gjorde den vanskelig å lese.
- Infrarødt, missiler og droner skal følge skipet. Retningen spilleren har satt, er i forhold til baugen og dreier med når skipet svinger. Den er rett fram fra start. At radarsektoren gjør det samme, er forslag.
- Skipet skal ha et våpen for kort hold. Kanonene skyter av seg selv når et skip kommer innenfor rekkevidde, og spilleren velger mellom å holde ilden og fri ild. Det fremmede skipet har også kanoner. Tallene er forslag.
- Hva dronene gjør, er ikke bestemt av Jakob ennå.
- Fienden kan oppdage dronene til spilleren. Den sender ut et varsel som sier hvilken retning dronen kom fra, og den nærmeste patruljen undersøker. At varselet går på fiendens radio, og alle tallene, er Claudes tolkning.
- Spillet har kodede meldinger. Detaljene er forslag.
- Drivstoff er droppet inntil videre.
- Systemene skal finpusses ett om gangen. Styring og fart var først, og så radaren.
- Temaet er en by som jungelen har overtatt, i et framtidsscenario. Grafikken skal være gammeldags militær og minne om militærsystemer. Av seks skisser valgte Jakob flyfoto: kartet er et kornete, svart-hvitt rekognoseringsfoto, og panelet er et svart instrumentpanel med lysmaling. Utformingen i detalj er forslag.
- Kartet skal være mye større, og skipet mye raskere. Tallene er forslag.
- Baser og radarer skal synes i selve kartbildet. De fientlige stasjonene synes først når de er oppdaget, som før.
- Kartet er dempet utenfor det som er innen synsvidde. At synsvidden er 6 nm, og at også dronene lyser opp rundt seg, er forslag.
- Skipet er et oppdiktet framtidsskip bygget på militær stil fra 1940-tallet. Utformingen er forslag.
- Det finnes ingen levende byer. Ruinene er landskap, og gjør ikke noe i spillet.
- Navn, grafikk og verden er våre egne, og navnene er ikke valgt ennå. Koden bruker derfor nøytrale navn som `vessel`, `depot`, `signal` og `bearing`.
- Mobil kommer først, med stående format og touch.
- Spillet lages i TypeScript og Vite, som PWA.
- Simuleringen holdes adskilt fra grafikken og testes.
- Vi bygger i små, spillbare steg og ikke utover milepælen.

## Fanene

Panelene har bare betjening og korte statuslinjer. Hvert verktøy har sin egen rad, med en strek i samme farge som på kartet. Retningen til hvert verktøy står som kompasskurs, den samme som på skiva.

Topplinja, kartet, gradeskiva, fartsspaken og raden med skrog, tid og fart er alltid synlige. Fanen bytter bare ut panelet, som er like høyt i alle faner, så kartet står stille.

| Fane | Rad | Betjening |
| --- | --- | --- |
| Sensorer | Radar | Vippebrytere for av/på og 360°/sektor, «Skive» og rekkevidde. Ser langt, men avslører skipet |
| | Infrarødt | «Skive». Passivt søk på kort hold, som ikke avslører skipet |
| | Lytting | Går av seg selv. Gir retningen til andres radar, ikke avstand |
| Radio | | Ordren, skip plukket opp av radar, og krypterte signaler fra det fremmede skipet |
| Våpen | Missil | «Skive» for retning og avstand, og «Skyt» |
| | Kanoner | Vippebryter for «Hold ild» og «Fri ild». De skyter selv på kort hold |
| | Drone | «Skive» for retning og avstand, og «Send». «Kall hjem» kommer når en drone er ute. Et forslag |

## Planen for reisen

Jakob sa ja til alle fire stegene, og byttet ut målet samtidig som steg 3 ble bygget.

1. **Reisen og depotene.** Bygget, se under. Hele spillet er på engelsk.
2. **Radarstasjonene.** Bygget, se under.
3. **Oppdraget og fiendens radio.** Bygget, se under.
4. **Flere fiender.** Bygget, se under. Tre skip med hvert sitt område, og ny balanse.

## Nå: den savnede soldaten

Ett luftskip starter på basen i rad 23, skal finne en soldat i den nordlige delen av kartet og fly tilbake. Sju depoter, to allierte radarstasjoner og området soldaten er i, er kjent. Fire skjulte, fiendtlige stasjoner og tre fremmede skip vokter veien. Kartet er tapt hvis et fremmed skip tar igjen spilleren eller skyter ned skipet. Kartet er 360 nm langt og bredt. En tur innom fire depoter tar rundt åtte timer i spillet: 16 minutter ved 1×, eller 4 ved 4×.

### Oppdraget

Oppdraget er bestemt av Jakob. Hvordan letingen virker, og alle tallene, er forslag.

- En gul, stiplet sirkel med radius 24 nm viser området soldaten er i. Soldaten er alltid inne i den, men sjelden i midten.
- Soldaten har en nødsender på en egen, oppgitt frekvens. Viseren for signalet stiger jo nærmere skipet er, fra 50 nm. Kartet kan derfor løses med bare radioen.
- Infrarødt ser soldaten som en varmekilde på 8 nm, en drone på 6 nm og skipet på 3 nm. Når skipet eller en drone har sett soldaten, vises stedet på kartet i stedet for sirkelen.
- Skipet plukker opp soldaten av seg selv innen 2 nm, når det flyr 20 knop eller saktere. Flyr det for fort, sier topplinja fra.
- Med soldaten om bord lyser basen gult. Kartet er vunnet når skipet er innen 5 nm av den, som er litt utenfor anlegget på kartet.

### Depoter og oppgraderinger

Fordelingen og tallene er forslag.

- Skipet starter med radio, tre narremål og vanlig skrog. De andre verktøyene er synlige, men låst, og raden sier hvilken rute depotet med systemet er i.
- Hvert depot har én fast oppgradering, som står på kartet med tegn og navn. Spilleren velger altså rute, ikke oppgradering.
- Det første depotet ligger 20 til 26 nm rett foran skipet, og gir lytting og nøkkelen til fiendens kode.
- De seks andre ligger to og to på hver side videre nordover, alle på den sørlige halvdelen. Hvilket som gir hva, er tilfeldig for hvert kart.

| Oppgradering | Gir |
| --- | --- |
| Lytting | Peiling av fiendens radar og søkerne i missiler, og nøkkelen til koden |
| Infrarødt | Sensoren |
| Radar | Radaren |
| Missiler | 3 missiler |
| Droner | 2 droner |
| Kanoner | Kanonene med 8 salver |
| Sterkere skrog | Halvannen gang så sterkt skrog og 3 narremål til |

- Et nytt depot reparerer også skipet, og gir ett missil og 3 salver til et skip som alt har missiler eller kanoner.
- Skipet legger til av seg selv innen 4 nm, altså overalt over anlegget og ved tegnet med navnet. Med 2 nm fløy en spiller som styrte mot tegnet, ofte forbi uten å få noe. Et depot det har vært ved, er svakt på kartet og gir ikke mer.
- Ingen sperre tvinger spilleren innom depotene.

### Radarstasjoner

At de finnes, at bildet til de allierte vises, og at de fientlige er skjult, har Jakob bestemt. Resten er forslag.

- Det er to allierte stasjoner, én mellom depotene og én midt på kartet. De står på kartet fra start, med rekkevidde (28 nm), stråle og ekko i grønt. De vises i alle faner, for de er ikke et instrument om bord.
- En alliert stasjon viser fremmede skip og missiler. Den melder ikke skipet til spilleren eller depotene, og den avslører ikke spilleren.
- Det er fire fiendtlige stasjoner: én mellom de nordligste depotene, to ved siden av hverandre nord for midten, og én nær toppen. Soldaten er minst 12 nm fra dem. Plassen varierer litt fra kart til kart.
- En fiendtlig stasjon ser spilleren på 20 nm, og kan høres på 48 nm med lytting. Hver radar har sin egen peilelinje. Siden stasjonen står stille, krysser linjene hverandre der den er.
- Ser den spilleren, flyr det nærmeste fremmede skipet mot stedet, uansett hvor langt unna det er. Med lytting om bord får spilleren et varsel. Uten får spilleren ikke vite det.
- Stasjonen kommer på kartet når radaren om bord treffer den eller en drone er innen 6 nm. Da vises rekkevidden som en rød, stiplet sirkel i alle faner. Å fly forbi er ikke nok.
- Stasjonene kan ikke ødelegges, og de skyter ikke.

### Styring

- Gradeskiva over fanene er den eneste måten å stille en retning på. Fra start styrer den skipet.
- «Skive» på et verktøy kobler den om, og lampa lyser. Bare ett kan være koblet til, og da holder skipet kursen det har. «Kurs» til venstre for skiva, eller et nytt trykk på «Skive», kobler den tilbake til skipet. Det gjør også et bytte av fane, så spilleren aldri stiller noe som ikke synes.
- Navnet står på skiva med store bokstaver over retningen. Skiva, lampa, raden i panelet og siktet på kartet har samme farge: kurs rosa, radar gul, infrarødt oransje, missil rød og drone blå.
- Er den koblet til missil eller drone, velger et drag opp eller ned avstanden, som står ved siden av retningen. 200 piksler går fra korteste til lengste. Draget låses til den retningen det begynner i, så det ikke endrer begge.
- Når skiva kobles om, ruller den til retningen verktøyet alt har. «Skive» for radaren slår også på sektoren.
- Gradeskiva viser 120° om gangen, med den valgte retningen i midten. Den rulles sidelengs, og et trykk på en grad velger den. Et drag mot venstre svinger mot styrbord.
- En hvit pil på skiva viser hvor baugen peker. Under en sving nærmer den seg midten når skiva viser kurs. Er den utenfor skiva, står den i kanten.
- Farten velges med spaken nede til høyre. Et trykk velger nærmeste trinn: stopp (0), sakte (20), halv (50) eller full (80 knop). Et drag velger farten i steg på 5 knop.
- Håndtaket viser farten som er valgt, og søylen ved siden av viser farten skipet har nå.
- Er skipet skadet, er den delen av spaken det ikke når, skravert.

### Kartet

- Kartet viser landskapet, skipet, kursstripa, basen, søkeområdet eller soldaten, depotene og det spilleren kan se: vrak, og et fremmed skip mens en drone ser det. Kommer et fremmed skip innen 6 nm, sier topplinja at det er svært nær, men ikke hvor.
- Egne droner, missiler og narremål vises også. Et missil mot spilleren vises når det er nær nok til å se.
- Landskapet er et flyfoto av den overgrodde byen, med elver, bydeler, ruiner, knuste kupler, brutte høybaner og skog. Det lages av frøet til kartet og er bare til å se på. Det gjør at spilleren ser at skipet flytter seg.
- Bakken er alltid grå. Alt med farge er derfor instrumenter, tegn eller skip. Feltene til verktøyene fylles svakt, så bildet synes under.
- Husene er mye større enn i virkeligheten, for ellers ville de ikke synes. 
- Basen, depotene og radarstasjonene er anlegg i bildet, med ryddet grunn, landingsplass, haller, tanker, master og parabol. De er større enn i virkeligheten, som husene. Tegnet med navn står over landingsplassen, og midt på anlegget når kartet er zoomet ut. Det står alltid så nær at skipet legger til når det flyr til tegnet. En fiendtlig stasjon tegnes først når den er funnet.
- Bildet er dempet utenfor 6 nm fra skipet og fra hver drone, med en tynn, lys ring der synet slutter. 6 nm er der mannskapet ser et annet skip. Instrumenter og tegn er like klare overalt.
- Skipet er et langt, naglet skrog med fire rotorer på vinger og glassnese, og viser oppgraderingene som er montert. Eget skip er olivengrått, og fremmede er rødbrune. Zoomes kartet langt ut, vises skipet som en pil.
- Kolonne A til X og rad 1 til 24 vises med tynne linjer, og navnene følger kanten av skjermen. Det er de samme rutene som radioen bruker.
- Verktøyene i den åpne fanen viser siktene sine svakt, og sensorene det de ser:
  - **Radar:** rekkevidden, strålen og ekkoene.
  - **Infrarødt:** sektoren sensoren ser, og en oransje stråle mot hver varmekilde. Strålen er alltid like lang, for avstanden er ukjent.
  - **Lytting:** fiolette linjer fra stedet der hver peiling ble målt. Søkeren i et missil gir en rød linje.
  - **Missil:** feltet der missilet søker.
  - **Drone:** hvor dronen skal, og hva den ser der.
  - **Kanoner:** rekkevidden som en ring.
- Når fanen byttes, forsvinner bildet, men instrumentet virker videre i bakgrunnen. En lampe i fanen viser at det er på eller har funnet noe. Markeringer blir stående.
- Radio viser bare kursstripa, som er svakt synlig i alle faner.
- Siktet til verktøyet skiva er koblet til, er tydelig. Det er det også i fire sekunder etter at en avstand er endret.
- Når fanen åpnes, skiva kobles om eller avstanden endres, zoomer kartet ut hvis siktet rekker lenger enn det viser. Det varer til fanen byttes. Flytter eller zoomer spilleren kartet selv, blir det som det er.
- Radarstasjonene spilleren kjenner, vises med rekkevidde i alle faner.
- «Whole map» viser hele kartet, så ruta kan planlegges. «Follow ship» går tilbake til skipet med samme zoom som før. Dette er et forslag.
- Kartet har ingen beskjeder. De kommer i topplinja.
- En rød pil peker inn mot skipet fra den kanten et missil kommer. Den vises i alle faner, og følger det spilleren vet: der missilet er sett, der søkeren høres, eller retningen fra varselet.
- Når tiden står stille, får kartet gulgrønn ramme og knappen «Pause. Fortsett», som går videre i 1×.

### Topplinja

- Den viser de tre oppgitte frekvensene, og under dem den siste meldingen som kan leses, fra egen side eller fienden. Navnet på nødsenderen lyser når hjulet står på den. Et trykk åpner Radio.
- En ny radiomelding lyser gulgrønt i fire sekunder. Et varsel, for eksempel et nytt system om bord, lyser gulgrønt i fem sekunder i stedet for radiomeldingen.
- Et nytt system, at soldaten er funnet og at soldaten er om bord, blir stående i fem sekunder. Peilinger og andre rutinevarsler venter til etterpå, og bare det nyeste vises.
- Et missil på vei gjør linja rød. Det står til missilet er borte, eller til et nyere varsel kommer.
- Fra start står det hvor skipet skal, og hvordan kursen og farten settes, til skipet er i fart.
- Høyden er fast, så kartet ikke flytter seg.

### Slutten på et kart

- Spillet stopper når kartet er vunnet eller tapt, og en sluttskjerm viser årsaken, tiden, om soldaten er reddet, antall besøkte depoter, hvor mange fiender som er ødelagt, og skroget.
- «Se på kartet» lukker den. «Nytt kart» ligger da nederst til venstre.

### Menyen

- Menyknappen ligger øverst til høyre. Spillet står stille mens menyen er åpen, og fortsetter i samme fart etterpå.
- Menyen sier også om spillet blir lagret.
- Menyen har «Fortsett», lyd av og på, «Nytt kart» og en kort hjelp til kartet, fanene og radioen. «Nytt kart» krever to trykk, siden det ikke kan angres.

### Lagring

- Spillet lagres på enheten hvert andre sekund, når appen legges bort, når kartet er slutt og når et nytt kart begynner. Det er ett spill om gangen, og ingen lagring å gå tilbake til.
- Når appen åpnes igjen, fortsetter turen der den var. Spillet står på pause til spilleren trykker «Fortsett». Et kart som er slutt, viser sluttskjermen igjen.
- Utsnittet av kartet, fanen og farten på tiden lagres ikke.
- Passer ikke det lagrede spillet med en ny utgave av spillet, begynner et nytt kart. `VERSION` i `src/sim/save.ts` økes når det trengs.
- Med `?seed=` i adressen blir ingenting lagret eller hentet.

### Markeringer

- En markering er spillerens eget notat. Den er ukjent (sirkel), depot (firkant) eller skip (trekant), står stille og påvirker ikke spillet. Spillet setter ingen selv, og retter dem ikke.
- Et kort trykk på kartet setter en markering, eller velger en som står der. Knapper nederst på kartet endrer typen eller sletter den. Et drag flytter kartet.
- Et trykk på et ekko setter markeringen nøyaktig der ekkoet var.
- Et trykk på en melding i radiologgen viser ruta i seks sekunder, uten å merke den. Er den utenfor skjermen, zoomer kartet ut til den synes.

### Radar

- Et ekko er en bue uten navn. Den lyser når strålen treffer, og falmer over tre runder. Et mål i fart etterlater derfor et spor.
- Når egen radar eller en alliert stasjon plukker opp et fiendtlig skip, sier topplinja hvilken rute det er i. Den sier det én gang, og ikke igjen før skipet har vært borte fra radaren i ti minutter. Ellers sier ikke spillet hva et ekko er, og det setter ingen markering av seg selv.
- Alle ekko kommer fra noe som er der. Det er ingen støy.
- **Rekkevidden** velges med en skyver, fra 8 til 24 nm. Skalaen over den viser hvor langt radaren ser, og den under hvor langt unna den høres. Radaren høres dobbelt så langt unna som den ser, så kort rekkevidde er tryggere. Dette erstatter forsterkningen, som ikke kostet noe uten støy.
- **Sektor** søker i 60° i stedet for rundt. Strålen kommer tilbake oftere, og et skip utenfor sektoren hører ikke radaren. Den rettes med gradeskiva og følger skipet.
- Et missil gir ekko som alt annet, men spillet varsler når det første kommer.

### Radioen til fienden

At den er tale på engelsk, er kort og saklig, og noen ganger oppgir steder, har Jakob bestemt. Ordene, navnene og tallene er forslag.

- Skipene og de fiendtlige stasjonene deler én frekvens. Hvert skip har egen stemme: «Patrol One» i syd, «Patrol Two» på midten og «Patrol Three» i nord. Stasjonene heter «Radar station». Alt de sier, kommer av noe som skjer: de er på patrulje, hører radaren til spilleren, blir varslet av en stasjon, leter, ser spilleren, skyter, treffer, bommer, oppdager eller skyter ned en drone, oppdager et missil eller gir opp.
- Rutinemeldinger kommer hvert åttende minutt i spillet, fra skipene etter tur og så en stasjon. Under jakt kommer de hvert femte, fra dem som jakter. Et skip som ser spilleren akkurat nå, sier ikke at det leter. Rutinemeldingene på patrulje oppgir aldri ruta. Et skip som leter, oppgir den annenhver gang. En stasjon som ser spilleren, et skip som svarer eller undersøker en drone, og et skip som gir opp, oppgir den alltid.
- Den samme sier ikke det samme igjen før etter fire minutter.
- Det første depotet på reisen gir nøkkelen, som også leser de gamle meldingene i loggen. Uten nøkkel vises bare bokstavgrupper, og talen er forvrengt. Den gamle koden, som kunne knekkes, er fjernet, siden meldingene ikke lenger bare er to ruter.
- Hver type melding har én fast formulering i `src/view/radio/lines.json`, så den kjennes igjen med en gang. Meldingen begynner med hvem som melder. Er ruta oppgitt, er det ruta til den som melder: «Patrol One at K14: Contact lost. Returning to patrol.» Simuleringen velger hva som meldes, og visningen har ordene.
- Talen er spilt inn på forhånd med fire syntetiske stemmer (Kokoro, åpen kildekode) av `tools/make-voices.py`. Spillet bruker ingen modell mens det kjører. Stemmene kan byttes med ekte opptak uten å endre koden.
- Lyden går gjennom et smalt lydbånd med sus. Den stopper når spillet står stille, og kan slås av i menyen. Nødsenderen piper raskere jo nærmere skipet er.

### Radio

- Operasjonen og fienden høres hele tiden. Hjulet er en egen mottaker for nødsenderen, og at den fortsatt må stilles inn, er Claudes tolkning. Alle tre frekvensene er oppgitt i topplinja. De er nye for hvert kart.
- Hjulet ruller en skala under en fast nål, og hopper ikke til senderen. Viseren for nødsenderen slår ut fra 0,5 MHz unna, og er på topp midt på frekvensen. Pipene høres innen 0,06 MHz.
- Operasjonen gir bare ordren som gjelder. Meldingene om hvor depotene ligger, og de jevnlige meldingene om hvor fienden er sett, er fjernet.
- Fanen viser hjulet, loggen og viseren for signalet.
- Topplinja viser den siste ordren eller meldingen fra fienden i alle faner. Et skip på radaren står der som et varsel i fem sekunder, og deretter i loggen.
- Loggen har meldinger fra begge sider, nyeste først: ordren som gjelder, de seks siste skipene plukket opp av radar og de seks siste meldingene fra fienden. Et trykk på en melding med en hel rute viser den på kartet.
- Nye meldinger lyser opp i topplinja i stedet for å dekke kartet med tekst.

### Infrarødt

- Sensoren ser en sektor på 60°, og spilleren må selv velge hvor den peker.
- Den sitter fast i skipet. Peker den 30° om babord, gjør den det også etter en sving. Kartet har fortsatt nord opp.
- Den viser retning og hvor sterk varmen er, men ikke avstand eller hva kilden er.
- Et skip og et missil synes på 16 nm, og soldaten på 8 nm. Depotene vises ikke, siden de er kjent.
- Den er alltid på og avslører ikke skipet.

### Missiler

- Oppgraderingen gir tre missiler, og hvert nye depot etter det gir ett til.
- Siktet følger skipet, men et missil som er skutt, holder kursen det fikk.
- Spilleren velger retning og hvor langt missilet flyr før det begynner å søke, fra 4 til 40 nm.
- Etter det ser det 6 nm fram i en kjegle på 90°, og søker over en strekning på 6 nm. Finner det et skip, låser det på og treffer.
- Radar gir både retning og avstand, mens en peilelinje bare gir retning. Da må spilleren gjette avstanden eller krysse linjer.
- Når søkeren slås på, kan den høres på 48 nm. Et bomskudd kan derfor lokke skipet mot spilleren.
- Er flere skip i feltet, låser missilet på det nærmeste. Et ødelagt skip blir stående som et vrak på kartet. Det kommer ikke noe nytt.

### Droner

Dette er Claudes forslag til hva dronene gjør.

- Oppgraderingen gir to droner. Spilleren velger retning og avstand, fra 4 til 120 nm. Siktet følger skipet til dronen er sendt.
- En drone flyr i 240 knop, venter 5 minutter ved målet og flyr så hjem. En tur helt ut og hjem tar litt over en time i spillet. Den kan kalles hjem før, og brukes igjen etterpå.
- Den ser 6 nm rundt seg hele veien. Den kjenner igjen et skip, der radaren bare gir et ekko.
- Topplinja sier hvilken rute skipet er i første gang en drone ser det.
- Dronen sender ikke noe som kan høres, men radar kan se den: en fiendtlig stasjon på 12 nm, og et fremmed skip på 8 nm når radaren er på. Er radaren av, kan dronen se skipet uten å bli oppdaget.
- Den som oppdager dronen, melder på fiendens radio hvor den kom fra: «Radar station: Drone detected. Came from 225°.» Det er motsatt av kursen dronen flyr akkurat da, så en drone på vei hjem peker bort fra spilleren. Hver drone meldes bare én gang per tur, og meldingen oppgir ikke ruta til den som melder.
- Det fremmede skipet som er nærmest dronen, svarer med ruta si og flyr til et punkt 30 nm tilbake langs kursen. Radaren er på hele veien. Ser det spilleren, begynner jakten. Ellers melder det «No contact. Returning to patrol.» Etter to timer i spillet gir det opp uansett. Et skip som nettopp har sett spilleren, bryter ikke av.
- Med nøkkelen til koden får spilleren et varsel i topplinja med retningen. Uten nøkkel får spilleren ikke vite det.
- Kommer dronen nærmere enn 3 nm fra et fremmed skip, blir den skutt ned. Er den ikke meldt før, blir den det da.

### Kanoner

- Kanonene rekker 6 nm, like langt som skipet ser et annet skip. Med fri ild sikter og skyter de selv på et skip som er så nær. Med hold ild skyter de ikke.
- Spillet starter med fri ild. Hold ild sparer salvene.
- En salve er fem granater som flyr rett fram og sprer seg. Kort hold gir flere treff, så det kan lønne seg å vente.
- Det tar 30 sekunder i spillet å lade, som er ett sekund på klokka ved 1×.
- Oppgraderingen gir 8 salver, og hvert nye depot etter det gir 3 til. Det fremmede skipet tåler 10 granater, mens ett missil er nok.
- Det fremmede skipet har de samme kanonene, men 4 salver, og får ikke flere. Det skyter når det er innen 6 nm, også når spilleren holder ilden. Det tar fortsatt spilleren igjen på 1,4 nm.
- Skroget vises med en viser, der det røde feltet betyr skade. En granat tar 10 % av et vanlig skrog, og et missil 50 %. Med vanlig skrog er skipet skadet på 50 % eller mindre og går høyst 60 knop, og på 0 % er det skutt ned.
- Egne granater er gule på kartet, og fiendens er røde.

### De fremmede skipene

Antallet og områdene er forslag.

- Det er tre. Hvert har sitt område: depotene i syd, midten og toppen av kartet. Der patruljerer de rundt depotene, stasjonene og søkeområdet. Det første depotet vokter ingen.
- Under jakt følger et skip spilleren ut av området sitt, og flyr tilbake når det gir opp. Resten av punktene gjelder hvert av dem.
- Det har radaren på i 10 minutter og av i 5, forskjøvet fra de andre.
- Når radaren er på, kan spilleren høre den på 48 nm og få en retning.
- Hører det spillerens radar, flyr det mot lyden. Det får bare en retning, slik spilleren også gjør.
- Ser det spilleren, på 10 nm med radar eller 6 nm uten, flyr det rett mot spilleren.
- Under jakt er radaren alltid på, så spilleren kan høre at det kommer.
- Det flyr 56 knop under jakt, og spilleren kan fly fra det i full fart. Uten nye spor i 20 minutter gir det opp.

### Missiler mot spilleren

Dette er også Claudes forslag.

- Hvert fremmede skip har ett missil, så det er tre på kartet, som før. Det skyter når det har jaktet i 2,5 minutter.
- Vet det bare retningen, gjetter det avstanden, og kan bomme.
- Et missil flyr i 280 knop. Spilleren får vite om det når det gir ekko på radaren, er nær en drone eller er 4 nm unna, eller når søkeren høres. Infrarødt viser det bare som en varmekilde. Da stopper tiden, så det går an å velge. Å slippe narremål starter ikke tiden igjen.
- Forsvaret er tre narremål. Knappen ligger på kartet i alle faner så lenge et missil er på vei. Narremålet blir liggende og brenne i halvannet minutt, og missilet velger det i 8 av 10 tilfeller. Skipet må likevel 0,6 nm unna, ellers tar det skade av eksplosjonen.
- Et missil tar halve skroget, så to treff skyter ned skipet. Med sterkere skrog tåler skipet to. Et nytt depot reparerer alt. Et depot skipet har vært ved, gjør det ikke.

### Forslag som er bygget inn

Dette er valgt av Claude for å få steget spillbart. Alt kan endres.

| Valg | Hvorfor |
| --- | --- |
| Retningen velges på gradeskiva, med piltaster for enkeltgrader på en datamaskin | Alltid tilgjengelig, og nøyaktig nok med tommelen |
| Fartsspaken har fire trinn, og kan dras i steg på 5 knop | Ligner en maskintelegraf, er lett å treffe og gir mer kontroll ved behov |
| Spaken viser både valgt og faktisk fart | Skipet svarer tregt, og spilleren ser at det er på vei |
| Gradeskiva viser hvor baugen er og hvilken vei den svinger | Spilleren ser at ordren er mottatt, og hvor mye av svingen som gjenstår |
| Skipet svinger og endrer fart gradvis | Det skal kjennes tungt som et skip, og spilleren må tenke litt fram |
| Uten fart svinger ikke skipet | Styringen virker bare når skipet beveger seg |
| Stripa viser den faktiske veien, også svingen | Spilleren ser hvor skipet kommer til å gå |
| Stripa er stiplet når farten er satt til stopp | Kursen er valgt, men skipet skal ingen steder |
| Avstand er i nautiske mil og fart i knop | Brukes både til sjøs og i luften |
| Kartet har ingen kant mot vest, øst og sør, og følger skipet | Det er ikke noe å støte på ennå |
| Spillet åpner i Radio | Det er det eneste som virker fra start |
| Radaren er av fra start og slås på av spilleren | Å slå den på skal bli et valg med risiko |
| Strålen går rundt, og et ekko kommer først når den treffer | Bildet er litt gammelt, og ekkoene må følges med på |
| En lampe i fanen lyser når radaren er på | Den skal ikke bli glemt når en annen fane vises |
| Lyttingen er alltid på | Den avslører ikke skipet, så det er ikke noe å velge bort |
| Den nyeste peilelinja oppdateres, og én linje blir stående hvert femte minutt | Spilleren ser hvordan retningen endrer seg |
| Peilelinjene begynner på stedet der de ble målt | Spilleren kan se på kartet hvor de krysser |
| Spillet regner ikke ut hvor linjene krysser | Senderen flytter seg, og å tolke linjene er en del av spillet |
| Å bli tatt igjen avslutter kartet | En enkel følge til kampen er på plass |
| Rutene er 15 nm store, med kolonne A til X og rad 1 til 24 | Radioen trenger noe å vise til |
| Feltet missilet søker i, vises på kartet i Våpen | Spilleren kan sammenligne med det radaren viste |
| Tiden stopper når et missil oppdages | Et missil er framme på få sekunder, også ved 1× |
| Et skadet skip er litt raskere enn det fremmede skipet under jakt | En skade skal være farlig, men ikke avgjøre kartet alene |
| 4× går ned til 1× når et fremmed skip kommer på synsavstand | Da må spilleren rekke å velge |

### Tallene

Tallene ligger i `src/sim/config.ts`.

- Fra stopp til full fart tar det omtrent tre minutter i spillet.
- Ved full fart svinger skipet opptil 84° i minuttet. Svinghastigheten synker med farten, så svingen blir omtrent like vid uansett fart.
- Ved 1× går det 30 sekunder i spillet per sekund på klokka, og ved 4× går det to minutter.
- Radaren ser 8 til 24 nm og kan høres på det dobbelte. En runde tar ett minutt i spillet.
- Depotene etter det første ligger rundt 114, 64 og 15 nm sør for midten, 26 til 66 nm til hver side.
- Skipet merker et annet skip på 6 nm.
- Peilefeilen har et standardavvik på 3° og er aldri over 7°.

### Det vi vet om balansen

At fienden kan oppdage droner, kom etter målingene under, og er ikke målt.

Målt på 100 kart etter at kartet ble tre ganger så langt og bredt og skipet fire ganger så raskt. En automatisk spiller flyr i full fart, slipper narremål, har fri ild og finner soldaten med nødsenderen. «Viker» vet alltid hvor det nærmeste skipet er, og svinger unna på 12 nm. En ekte spiller er et sted mellom de to.

| Rute | Vant uten å vike | Vant når den viker | Timer per seier |
| --- | --- | --- | --- |
| Rett til soldaten | 50 % | 98 % | 7,1 til 7,9 |
| Bare det første depotet | 45 % | 98 % | 7,1 til 8,0 |
| Fire depoter, det nærmeste i hvert par | 53 % | 99 % | 7,7 til 8,4 |
| Alle sju | 67 % | 99 % | 10,9 til 11,8 |

Den som alltid vet hvor skipene er, vinner nesten hver gang. Det kan bety at spillet er blitt for lett for en som bruker sensorene godt, og bør prøves av et menneske.

#### Før kartet ble større

Tallene her og videre gjelder det gamle kartet på 120 nm og et skip på 20 knop.

Målt på 200 kart med tre fremmede skip, og en automatisk spiller som flyr i full fart, slipper narremål og har fri ild når den har kanoner. Den finner soldaten bare ved å svinge når signalet fra nødsenderen faller, og bruker ikke meldingene fra fienden. «Viker» vet alltid hvor det nærmeste skipet er, og svinger unna på 6 nm. En ekte spiller er et sted mellom de to.

| Rute | Vant uten å vike | Med ett skip | Vant når den viker | Med ett skip | Timer per seier |
| --- | --- | --- | --- | --- | --- |
| Rett til soldaten | 36 % | 52 % | 74 % | 69 % | 9,9 |
| Bare det første depotet | 40 % | 50 % | 76 % | 68 % | 9,6 |
| Fire depoter, det nærmeste i hvert par | 52 % | 73 % | 89 % | 88 % | 10,6 |
| Alle sju | 72 % | 80 % | 97 % | 89 % | 16,7 |

Tre skip straffer altså den som ikke følger med, mens den som vet hvor de er og viker, klarer seg like godt som før. Det gjør radaren og radioen viktigere. Med tre missiler og seks salver per skip vant den som tok fire depoter, bare 35 % uten å vike og 56 % når den vek, så skipene fikk ett missil og fire salver hver. Den som viker, taper nå sjeldnere enn med ett skip, fordi hvert skip er svakere bevæpnet.

Målingene videre er fra det gamle målet, der spilleren lette etter tre skjulte depoter.

Målt på 100 kart etter at jammingen ble fjernet, med en automatisk spiller som følger rutene fra radioen og slipper narremål:

| Spiller | Vant | Skutt ned | Kom ikke fram i tide | Timer per seier |
| --- | --- | --- | --- | --- |
| Uten radar, viker aldri | 80 % | 20 % | 0 % | 2,7 |
| Uten radar, viker på 5 nm | 39 % | 15 % | 46 % | 2,7 |
| Med radar, viker på 5 nm | 65 % | 17 % | 18 % | 6,0 |

De to første er helt like som før, for disse spillerne brukte aldri jammeren. Tallene sier derfor ikke hvor mye en spiller som brukte den, har mistet. Målingen lenger ned antyder at narremål alene beskytter omtrent like godt mot missiler.

Etter at depotene ble samlet på operasjonsfrekvensen: En automatisk spiller som aldri brukte radar, fløy til rutene fra radioen og aldri vek unna, vant 80 % av 100 kart og ble skutt ned på 20 %. En seier tok 2,7 timer i spillet, eller drøyt fem minutter ved 1×. Å finne depotene stille er altså lettere enn da spilleren måtte lete etter frekvensene.

Kanonene er målt med fri ild mot et skip som kom rett mot en spiller som lå stille, på 200 kart:

| Spredning (standardavvik) | Vant duellen |
| --- | --- |
| 2° | 99,5 % |
| 3° | 78 % |
| 4° (valgt) | 36 % |
| 5° | 18 % |

Tabellen er fra før det fremmede skipet fikk kanoner. Med kanoner på begge ødela spilleren som lå stille, det andre skipet på 42 % av 200 kart. De andre gangene ble spilleren tatt igjen eller skutt ned.

På hele kart fløy en automatisk spiller mot depotene med radaren på full rekkevidde og brukte narremål. Målt på 100 kart:

| Spiller | Vant | Skutt ned | Tatt igjen |
| --- | --- | --- | --- |
| Viker aldri, fri ild | 35 % | 64 % | 1 % |
| Viker aldri, hold ild | 9 % | 62 % | 29 % |
| Snur når skipet er nærmere enn 5 nm | 67 % | 28 % | 0 % |

På de siste 5 % av kartene kom spilleren som snudde, aldri fram. Før det fremmede skipet fikk kanoner, vant den som aldri vek, 72 % med fri ild. Nå lønner det seg altså å vike, og kanonene er en nødløsning.

Tallene videre er fra før kanonene og før radaren ble endret.

Målt på 100 kart etter at jammeren kom. Drivstoff var med, men tanken gikk aldri tom i denne målingen.

En spiller som fløy rett mot depotene i full fart, med radaren alltid på:

| Svar på missiler | Skader per kart | Skutt ned | Tatt igjen | Vant |
| --- | --- | --- | --- | --- |
| Svinger unna | 0,84 | 40 % | 23 % | 37 % |
| Svinger unna med jammer | 0,29 | 2 % | 47 % | 51 % |
| Svinger unna med narremål | 0,30 | 3 % | 41 % | 56 % |
| Begge deler | 0,08 | 0 % | 42 % | 58 % |

Med egen radar av ble den tatt igjen på 60 % av kartene med jammer, mot 41 % uten. Jammeren er altså et godt forsvar mot missiler, men den røper hvor skipet er.

De kodede meldingene er ikke målt.

#### Før jammeren

Målt på 100 kart etter at det fremmede skipet begynte å skyte, med en automatisk spiller som fløy rett mot depotene i full fart og ikke flyktet fra skipet:

| Egen radar | Forsvar mot missiler | Skutt ned | Tatt igjen | Vant |
| --- | --- | --- | --- | --- |
| Alltid på | Ingen | 28 % | 55 % | 17 % |
| Alltid på | Svinger unna | 47 % | 32 % | 21 % |
| Alltid på | Svinger unna og slipper narremål | 3 % | 41 % | 56 % |
| På i 4 av 30 minutter | Svinger unna og slipper narremål | 10 % | 72 % | 18 % |
| Alltid av | Svinger unna og slipper narremål | 8 % | 47 % | 45 % |

Narremålene virker altså, mens det å bare svinge unna ikke hjelper mot missiler. Med narremål er det farligste fortsatt å bli tatt igjen. Korte radarsøk lønte seg ikke for en spiller som ikke flykter etterpå.

Den stille spilleren, som ikke bruker radar og viker unna varmekilder, vant 87 % av 100 kart uten å bruke narremål.

To droner sendt i tilfeldige, motsatte retninger fant minst ett depot på 10 % av 100 kart med 16 nm, 20 % med 30 nm og 22 % med 60 nm. En lang tur er altså ingen snarvei uten spor å gå etter.

#### Før det fremmede skipet kunne skyte

En automatisk spiller som fløy rett mot depotene uten å bry seg om det fremmede skipet, ble tatt så ofte på 100 kart:

| Egen radar | Tatt |
| --- | --- |
| Alltid av | 42 % |
| På i 5 av 30 minutter | 57 % |
| Alltid på | 74 % |

En som slo av radaren og snudde når det fremmede skipet kom nærmere enn 8 nm, ble aldri tatt. Med radaren på i 5 av 30 minutter fant den alle depotene på 97 % av kartene. Radaren har altså en pris, og den som følger med, kommer unna.

En annen automatisk spiller brukte aldri radar. Den fant frekvensene, fløy til rutene og fulgte varmen det siste stykket. Når den vek unna varmekilder på vei til ruta, vant den da 92 % av 100 kart og ble tatt på 6 %. Uten å vike ble den tatt på 50 %. Kartet kan altså vinnes stille, men ikke uten å følge med.

Missilene er målt på 150 kart, med to missiler og ett til per depot, og ett skudd om gangen:

| Spilleren skyter etter | Treff per skudd | Ødela skipet |
| --- | --- | --- |
| Radarkontakt | 91 % | 100 % |
| Peiling, søk fra 18 nm | 68 % | 88 % |
| Peiling, søk fra 12 nm | 30 % | 77 % |
| Peiling, søk fra 5 nm | 0 % | 0 % |

Avstanden betyr altså mye. Å skyte etter radar traff nesten alltid. Den automatiske spilleren visste også hvilken kontakt som var skipet, og det gjør ikke en vanlig spiller.

Den første spilleren visste hvor depotene lå, så tallene er best til å sammenligne valg.

## Lagt til side

Jammeren blindet radar og missiler innen 10 nm, men hørtes på 36 nm. Jakob fjernet den. Siste utgave ligger i commit `d10f429`.

Første utgave hadde også drivstoff og peilelinjer. Koden ligger i commit `d84c3b4` i PR 1. Peilelinjene er tilbake i ny form i Sensorer.

Drivstoff kom tilbake i commit `34da5f5`, med en ring for rekkevidden, forbruk som steg med farten, og påfyll på depotene. Jakob droppet det inntil videre. En stille spiller som ikke fulgte med på tanken, gikk tom på 31 % av 100 kart i full fart og 18 % i halv.

Et tidligere mål var å nå den øverste raden på kartet. Siste utgave ligger i commit `d3677b2`.

Første mål var å finne tre skjulte depoter, der radioen ga kolonne og rad i to meldinger og nøklene kom fra de to første depotene. Siste utgave ligger i commit `b41f98b`.

Det vi lærte: å krysse peilinger vant 94 % av 200 kart, mens å bare følge siste signal vant 92 %. Krysspeiling må lønne seg mer hvis den skal være kjernen i spillet.

## Utseende

Kartet er et svart-hvitt flyfoto sett ovenfra, med mørke kanter og siktemerker. Panelet er svart metall med lysmaling, og fanene har sjablongskrift. Gulgrønt viser det som er valgt og det som er nytt, og «Skyt» har varselstriper. På kartet er ekko og radar gule, kursen magenta, peilelinjer fiolette, varme oransje, fremmede skip og missiler røde, droner blå og allierte grønne. Eget skip er olivengrønt. Skriften er Barlow Semi Condensed og Stardos Stencil, begge med åpen lisens.

## Åpne spørsmål

- Er 80 knop og et kart på 360 nm riktig? Tallene er forslag, og bør prøves på telefonen.
- Skal missiler kunne ødelegge en fiendtlig radarstasjon?
- Hva skal dronene gjøre? Nå speider de. De kan også angripe, eller lure det fremmede skipet bort.
- Skal soldaten også svare på radioen med tale?
- Er tre narremål og ett treff med skade passe vanskelig?
- Hvor tregt skal skipet svare på ny kurs og fart?
- Skal skipet kunne gå bakover?

## Ikke bygget ennå

Vær er ikke med. Landskapet påvirker ikke spillet. På radaren mangler peilelinje og avstandsring til måling, og følging av mål.

## Night Intercept – visuell overhaling

Jakob har valgt det mørke Night Intercept-konseptet med fysisk instrumentpanel, ny luftskipform, mer realistisk kart, mye røyk og motorlyd. Arbeidet tar utgangspunkt i claude/project-thread-w7h6cz, og beholder de jungelbevokste byruinene og eksisterende spillregler.

Første implementasjon: mørkt metall og innfelte glass, mekanisk belyst skala og spak, egen tegnet 2,5D-fartøygrafikk med nagler, fire rotorer og synlige oppgraderinger, eksos i verdenskoordinater, filmkorn på de eksisterende kartflisene, og syntetisk motor-, vind- og bryterlyd. Motorlyden dempes under radiosendinger og stoppes med pause og lyd av. Visuelle detaljer og lyd er kun presentasjon og røper ikke skjulte fiender. Videre fotorealistisk teksturarbeid og fysisk testing på mobil er fortsatt forslag.
