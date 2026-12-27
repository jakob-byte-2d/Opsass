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
  /** Reisen går fra syd til nord. Kartet er vunnet når skipet når den øverste raden. */
  journey: {
    /** Nesten nederst på kartet. y vokser sørover, og 0 er midt på. */
    start: { x: 0, y: 52.5 },
    /** Så mange rader øverst regnes som målet. */
    goalRows: 1,
  },

  depots: {
    /** Det første depotet ligger rett foran skipet, denne avstanden unna. */
    firstMin: 8,
    firstMax: 10,
    /** Så mange grader kan det ligge til siden for nord. */
    firstSpread: 20,
    /** De andre ligger to og to, ett på hver side, rundt disse stedene fra syd til nord. */
    bands: [24, -3, -30],
    bandSpread: 5,
    sideMin: 10,
    sideMax: 28,
    /** Så nær må skipet være for å legge til. */
    dockRange: 1,
  },

  /** Radarstasjonene på bakken. x og y er nautiske mil fra midten, og y vokser sørover. */
  stations: {
    allyRange: 14,
    /** Så langt ser en fiendtlig stasjon spilleren. Den høres like langt som andre radarer. */
    enemyRange: 10,
    /** Så nær må skipet være for å oppdage en fiendtlig stasjon. */
    sightRange: 4,
    /** Minste avstand til et depot. */
    depotGap: 9,
    spread: 3,
    /** Fra syd til nord. De fientlige ligger mellom depotene, så veien rett nord er voktet. */
    zones: [
      { side: 'ally', y: 35, from: -18, to: 18 },
      { side: 'enemy', y: 11, from: -14, to: 14 },
      { side: 'ally', y: -3, from: -5, to: 5 },
      { side: 'enemy', y: -17, from: -24, to: -6 },
      { side: 'enemy', y: -17, from: 6, to: 24 },
      { side: 'enemy', y: -43, from: -14, to: 14 },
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
    messageSeconds: 900,
    /** Så mange observasjoner av fienden, og så mange signaler fra den, husker loggen. */
    loggedSightings: 4,
  },

  /** De kodede meldingene til det fremmede skipet. */
  codes: {
    patrolSeconds: 600,
    /** Under jakt melder det oftere. */
    huntSeconds: 300,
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
    stock: 3,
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

  /** Det fremmede skipet. Det svinger som spilleren, men har en svakere radar. */
  stranger: {
    patrolSpeed: 9,
    /** Lavere enn full fart for spilleren, så det går an å stikke av. */
    huntSpeed: 14,
    /** Så langt fra et depot kan patruljepunktene ligge. */
    patrolRadius: 10,
    /** Starter ved et depot så nær midten av kartet, målt nord og sør. */
    startWithin: 10,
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
    salvos: 6,
  },
} as const;
