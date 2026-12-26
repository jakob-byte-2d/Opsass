/** Tallene som styrer balansen. Fart er i knop og vinkler i grader. */
export const CONFIG = {
  /** Fartstrinnene spilleren kan velge. */
  speeds: [
    { name: 'Full', knots: 20 },
    { name: 'Halv', knots: 13 },
    { name: 'Sakte', knots: 6 },
    { name: 'Stopp', knots: 0 },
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
  depots: {
    count: 3,
    /** Avstand fra forrige punkt i kjeden (start, depot 1, depot 2). */
    minStep: 14,
    maxStep: 20,
    minSeparation: 12,
    /** Så nær må skipet være for å se hva en kontakt er. */
    sightRange: 1,
  },

  radar: {
    /** Lengste rekkevidde spilleren kan velge. Kortere enn `depots.minStep`, så ingenting synes fra startpunktet. */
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

  /** Rutenettet rekker akkurat rundt alle steder et depot kan ligge. */
  grid: {
    cellSize: 5,
    cells: 24,
  },

  /** Frekvenser er i kHz. */
  radio: {
    minFrequency: 3000,
    maxFrequency: 9000,
    step: 100,
    minGap: 600,
    /** Så langt fra en sender begynner spilleren å høre at det er noe der. */
    bandwidth: 500,
    /** Tid mellom hver melding fra operasjonen. */
    messageSeconds: 300,
    /** Hver så mange meldinger sier hvor fienden er sett. Resten gjelder depotene. */
    sightingEvery: 3,
    /** Så mange observasjoner av fienden, og så mange signaler fra den, husker loggen. */
    loggedSightings: 4,
  },

  /** De kodede meldingene til det fremmede skipet. */
  codes: {
    patrolSeconds: 600,
    /** Under jakt melder det oftere. */
    huntSeconds: 300,
    /** Hvert nytt depot gir én nøkkel, til spilleren har alle. */
    keys: 2,
  },

  /** Jammeren forstyrrer radar og missiler, men høres lenger unna enn radaren. */
  jammer: {
    range: 10,
    exposureRange: 36,
    /** Full lading varer så lenge, og tar så lang tid å få tilbake. */
    runSeconds: 600,
    chargeSeconds: 1800,
    minCharge: 0.1,
    /** Så ofte får det fremmede skipet en peiling på støyen. */
    heardEvery: 120,
    /** Så nær ser en søker skipet likevel. */
    burnThrough: 1,
  },

  infrared: {
    /** Et skip er varmere enn et depot, og synes lenger unna. */
    depotRange: 4,
    vesselRange: 8,
    fieldOfView: 60,
    /** Etter så lenge ute av syne varsles en kilde som ny. */
    forgetSeconds: 900,
  },

  missiles: {
    startStock: 2,
    /** Så mange får skipet på hvert depot det finner. */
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
    /** Ett missil skader skipet, og to skyter det ned. */
    missile: 5,
    /** Fra hit og ned er skipet skadet og går saktere. */
    damagedAt: 5,
  },

  /** Kortdistansevåpenet. Det når like langt som skipet kan se et annet skip. */
  guns: {
    startStock: 8,
    /** Så mange salver får skipet på hvert depot det finner. */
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
    /** Starter så langt bak depotet som ligger lengst unna spilleren. */
    startBeyond: 8,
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
