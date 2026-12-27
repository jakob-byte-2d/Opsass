/** Tallene som styrer balansen. Fart er i knop og vinkler i grader. */
export const CONFIG = {
  /** Fartstrinnene spilleren kan velge. */
  speeds: [
    { name: 'Full', knots: 20 },
    { name: 'Half', knots: 13 },
    { name: 'Slow', knots: 6 },
    { name: 'Stop', knots: 0 },
  ],
  fullSpeed: 20,
  /** Fra stopp til full fart tar omtrent tre minutter. */
  knotsPerSecond: 0.11,
  /** Svinghastighet ved full fart. Den synker med farten, og uten fart svinger ikke skipet. */
  turnPerSecond: 0.7,
  /** Hvor fort svingen bygger seg opp og avtar, per sekund i andre. */
  turnBuildUp: 0.1,
  /** Skipet demper svingen når det nærmer seg kursen. Høyere tall gir tidligere demping. */
  turnEaseSeconds: 12,

  /** Avstander er i nautiske mil. */
  /** Oppdraget: finn soldaten nord på kartet, og fly tilbake til basen. */
  mission: {
    /** Skipet starter på basen, nesten nederst på kartet. y vokser sørover, og 0 er midt på. */
    base: { x: 0, y: 52.5 },
    /** Soldaten er mellom disse, og høyst så langt til siden for midten. */
    north: -48,
    south: -25,
    side: 35,
    /** Minste avstand til en fiendtlig radarstasjon. */
    stationGap: 6,
    /** Søkeområdet er en sirkel. Soldaten er høyst `searchError` fra midten av den. */
    searchRadius: 12,
    searchError: 9,
    /** Så langt unna høres nødsenderen. */
    beaconRange: 25,
    sightRange: 1.5,
    /** Så langt unna synes soldaten på infrarødt. */
    heatRange: 4,
    pickupRange: 1,
    /** Litt over «Slow», så skipet ikke må ned på nøyaktig 6 knop. */
    pickupSpeed: 6.5,
    homeRange: 1,
  },

  depots: {
    /** Det første depotet ligger rett foran skipet, denne avstanden unna. */
    firstMin: 8,
    firstMax: 10,
    /** Så mange grader kan det ligge til siden for nord. */
    firstSpread: 20,
    /** De andre ligger to og to, ett på hver side, rundt disse stedene fra syd til nord. */
    bands: [37, 22, 7],
    bandSpread: 2,
    sideMin: 12,
    sideMax: 30,
    /** Så nær må skipet være for å legge til. */
    dockRange: 1,
  },

  /** Radarstasjonene på bakken. x og y er nautiske mil fra midten, og y vokser sørover. */
  stations: {
    allyRange: 14,
    /** Så langt ser en fiendtlig stasjon spilleren. Den høres like langt som andre radarer. */
    enemyRange: 10,
    /** Minste avstand til et depot. */
    depotGap: 9,
    spread: 3,
    /** Fra syd til nord. Én fiendtlig vokter veien mellom depotene, og resten vokter nord. */
    zones: [
      { side: 'ally', y: 29, from: -6, to: 6 },
      { side: 'enemy', y: 14, from: -6, to: 6 },
      { side: 'ally', y: -4, from: -8, to: 8 },
      { side: 'enemy', y: -17, from: -28, to: -8 },
      { side: 'enemy', y: -17, from: 8, to: 28 },
      { side: 'enemy', y: -40, from: -14, to: 14 },
    ],
  },

  radar: {
    /** Lengste rekkevidde spilleren kan velge.  */
    range: 12,
    minRange: 4,
    startReach: 10,
    /** Standardavvik i grader og nautiske mil. */
    courseError: 0.8,
    rangeError: 0.08,
    /** Et ekko falmer over tre runder. */
    echoSeconds: 360,
    sectorWidth: 60,
    /** Med lengste rekkevidde. Radaren høres alltid dobbelt så langt unna som den ser. */
    exposureRange: 24,
    /** En runde tar to minutter, fire sekunder på klokka ved 1×. */
    degreesPerSecond: 3,
  },

  listening: {
    /** Standardavvik og største feil i en peiling. */
    errorSd: 3,
    errorMax: 7,
    /** Så lenge mellom hver linje som blir stående. Den nyeste oppdateres hele tiden. */
    logSeconds: 600,
    keepSeconds: 5400,
    /** Etter så lang stillhet regnes neste signal som nytt. */
    silenceSeconds: 1200,
  },

  /** Rutenettet er 120 nm langt og bredt. */
  grid: {
    cellSize: 5,
    cells: 24,
  },

  /** Frekvenser er i kHz. */
  radio: {
    minFrequency: 3000,
    maxFrequency: 9000,
    /** Senderne ligger på hele trinn, og hjulet på radioen går i finere trinn. */
    step: 100,
    tuneStep: 20,
    /** Så nær en sender er meldingene tydelige. */
    clearWithin: 60,
    minGap: 600,
    /** Så langt fra en sender begynner spilleren å høre at det er noe der. */
    bandwidth: 500,
    /** Tid mellom hver melding fra operasjonen om hvor fienden er sett. */
    messageSeconds: 600,
    /** Så mange observasjoner av fienden, og så mange meldinger fra den, husker loggen. */
    loggedSightings: 6,
  },

  /** Radioen til fienden. */
  codes: {
    /** Tid mellom rutinemeldingene. */
    patrolSeconds: 480,
    /** Under jakt melder skipene som jakter, oftere. */
    huntSeconds: 300,
    /** Rutinemeldingen utgår hvis noen har sagt noe så nylig. */
    quietSeconds: 150,
    /** Så lenge går det før det samme kan sies igjen. */
    repeatSeconds: 240,
    /** Hvor ofte senderen sier hvor den er. 1 er hver gang, 2 er hver andre. */
    tellsPosition: { patrol: 2, station: 2, tracked: 1, respond: 1, search: 2, lost: 1 },
  },

  infrared: {
    vesselRange: 8,
    fieldOfView: 60,
    /** Etter så lenge ute av syne varsles en kilde som ny. */
    forgetSeconds: 900,
  },

  missiles: {
    /** Så mange følger med oppgraderingen. */
    startStock: 3,
    /** Så mange får skipet på hvert nytt depot etter det. */
    depotStock: 1,
    speed: 120,
    /** Søkeren slås på etter en avstand spilleren velger. */
    minSeekFrom: 2,
    maxSeekFrom: 20,
    seekStep: 1,
    /** Drivstoffet rekker så langt etter at søket er begynt. */
    seekLength: 3,
    /** Med låst mål går det litt lenger. */
    lockedLength: 5,
    seekerRange: 3,
    seekerField: 90,
    turnPerSecond: 10,
    hitRange: 0.3,
  },

  /** Skroget til spilleren. En granat tar ett poeng. */
  hull: {
    full: 10,
    /** Med sterkere skrog tåler skipet to missiler, og får flere narremål. */
    reinforced: 15,
    decoys: 3,
    /** Ett missil skader skipet, og to skyter det ned. */
    missile: 5,
    /** Fra hit og ned er skipet skadet og går saktere. */
    damagedAt: 5,
  },

  /** Kortdistansevåpenet. Det når like langt som skipet kan se et annet skip. */
  guns: {
    /** Så mange salver følger med oppgraderingen. */
    startStock: 8,
    /** Så mange salver får skipet på hvert nytt depot etter det. */
    depotStock: 3,
    /** Granater i hver salve, og standardavviket i retningen deres. */
    shells: 5,
    spread: 4,
    speed: 900,
    range: 3,
    /** Så nær må en granat passere for å treffe. */
    hitRange: 0.05,
    /** Ett sekund på klokka ved 1×. */
    reloadSeconds: 30,
  },

  drones: {
    count: 2,
    speed: 60,
    minDistance: 2,
    /** Fra midten av rutenettet til kanten. */
    maxDistance: 60,
    distanceStep: 2,
    startDistance: 20,
    /** Så lenge blir en drone ved målet før den flyr hjem. */
    waitSeconds: 600,
    sightRange: 3,
    /** Så nær det fremmede skipet blir den skutt ned. */
    dangerRange: 1.5,
  },

  /** Missilene til det fremmede skipet, og forsvaret mot dem. */
  threats: {
    /** Per skip. */
    stock: 1,
    /** Det må ha jaktet så lenge før det skyter. Et kort radarsøk er derfor trygt. */
    aimSeconds: 300,
    reloadSeconds: 900,
    guessMin: 6,
    guessMax: 16,
    /** Tregere enn spillerens missiler, så det er tid til å svare. */
    speed: 80,
    seekerRange: 4,
    seekerField: 90,
    seekLength: 5,
    lockedLength: 6,
    turnPerSecond: 8,
    hitRange: 0.1,
    /** Så nær eksplosjonen tar skipet skade. */
    blastRange: 0.3,
    /** Spilleren ser et missil på denne avstanden uten andre sensorer. */
    sightRange: 2,
    decoys: 3,
    decoyChance: 0.8,
    decoySeconds: 180,
    /** Høyeste fart når skipet er skadet. Litt over jaktfarten, så det fortsatt går an å stikke av. */
    damagedSpeed: 15,
  },

  /** De fremmede skipene. De svinger som spilleren, men har svakere radar. */
  stranger: {
    patrolSpeed: 9,
    /** Lavere enn full fart for spilleren, så det går an å stikke av. */
    huntSpeed: 14,
    /** Ett skip i hvert område, fra syd til nord: depotene, midten og toppen. Målt i y. */
    areas: [
      { from: 0, to: 60 },
      { from: -30, to: 0 },
      { from: -60, to: -30 },
    ],
    /** Så langt fra stedene det vokter, kan patruljepunktene ligge. */
    patrolRadius: 10,
    /** Det sørligste starter ikke lenger sør enn dette, så spilleren får tid på seg. */
    startNorthOf: 10,
    /** Kortere enn spillerens radar, som derfor er det som oftest avslører spilleren. */
    radarRange: 5,
    radarOnSeconds: 1200,
    radarOffSeconds: 600,
    /** En peiling gir ikke avstand, så det flyr så langt før det gir opp. */
    chaseBearing: 10,
    /** Etter så lenge uten nye spor går det tilbake til patruljen. */
    memorySeconds: 1200,
    /** Skipene ser hverandre på denne avstanden uten radar. */
    sightRange: 3,
    catchRange: 0.7,
    /** Så mange granater tåler det. Ett missil er nok. */
    hull: 10,
    /** Færre salver enn spilleren, så en skuddveksling kan vinnes. */
    salvos: 4,
  },
} as const;
