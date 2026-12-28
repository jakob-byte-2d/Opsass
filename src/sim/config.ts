/** Tallene som styrer balansen. Fart er i knop og vinkler i grader. */
export const CONFIG = {
  /** Fartstrinnene spilleren kan velge. */
  speeds: [
    { name: 'Full', knots: 80 },
    { name: 'Half', knots: 50 },
    { name: 'Slow', knots: 20 },
    { name: 'Stop', knots: 0 },
  ],
  fullSpeed: 80,
  /** Fra stopp til full fart tar omtrent tre minutter. */
  knotsPerSecond: 0.44,
  /** Svinghastighet ved full fart. Den synker med farten, og uten fart svinger ikke skipet. */
  turnPerSecond: 1.4,
  /** Hvor fort svingen bygger seg opp og avtar, per sekund i andre. */
  turnBuildUp: 0.2,
  /** Skipet demper svingen når det nærmer seg kursen. Høyere tall gir tidligere demping. */
  turnEaseSeconds: 12,

  /** Avstander er i nautiske mil. */
  /** Oppdraget: finn soldaten nord på kartet, og fly tilbake til basen. */
  mission: {
    /** Skipet starter på basen, nesten nederst på kartet. y vokser sørover, og 0 er midt på. */
    base: { x: 0, y: 157.5 },
    /** Soldaten er mellom disse, og høyst så langt til siden for midten. */
    north: -144,
    south: -75,
    side: 85,
    /** Minste avstand til en fiendtlig radarstasjon. */
    stationGap: 12,
    /** Søkeområdet er en sirkel. Soldaten er høyst `searchError` fra midten av den. */
    searchRadius: 24,
    searchError: 18,
    /** Så langt unna høres nødsenderen. */
    beaconRange: 50,
    sightRange: 3,
    /** Så langt unna synes soldaten på infrarødt. */
    heatRange: 8,
    pickupRange: 2,
    /** Litt over «Slow», så skipet ikke må ned på nøyaktig 20 knop. */
    pickupSpeed: 21,
    /** Når ut over hele anlegget på kartet, som er 4,5 nm. */
    homeRange: 5,
  },

  depots: {
    /** Det første depotet ligger rett foran skipet, denne avstanden unna. */
    firstMin: 20,
    firstMax: 26,
    /** Så mange grader kan det ligge til siden for nord. */
    firstSpread: 20,
    /** De andre ligger to og to, ett på hver side, rundt disse stedene fra syd til nord. */
    bands: [114, 64, 15],
    bandSpread: 4,
    sideMin: 26,
    sideMax: 66,
    /** Så nær må skipet være for å legge til. Når ut over hele anlegget på kartet, som er 2,85 nm. */
    dockRange: 4,
  },

  /** Radarstasjonene på bakken. x og y er nautiske mil fra midten, og y vokser sørover. */
  stations: {
    allyRange: 28,
    /** Så langt ser en fiendtlig stasjon spilleren. Den høres like langt som andre radarer. */
    enemyRange: 20,
    /** En drone er mindre, og synes derfor ikke så langt. */
    droneRange: 12,
    /** Minste avstand til et depot. */
    depotGap: 18,
    spread: 8,
    /** Fra syd til nord. Én fiendtlig vokter veien mellom depotene, og resten vokter nord. */
    zones: [
      { side: 'ally', y: 87, from: -14, to: 14 },
      { side: 'enemy', y: 42, from: -14, to: 14 },
      { side: 'ally', y: -12, from: -20, to: 20 },
      { side: 'enemy', y: -51, from: -65, to: -20 },
      { side: 'enemy', y: -51, from: 20, to: 65 },
      { side: 'enemy', y: -120, from: -32, to: 32 },
    ],
  },

  radar: {
    /** Lengste rekkevidde spilleren kan velge.  */
    range: 24,
    minRange: 8,
    startReach: 20,
    /** Standardavvik i grader og nautiske mil. */
    courseError: 0.8,
    rangeError: 0.16,
    /** Et ekko falmer over tre runder. */
    echoSeconds: 180,
    sectorWidth: 60,
    /** Så lenge må et skip ha vært borte fra radaren før det meldes på nytt. */
    contactSeconds: 600,
    /** Med lengste rekkevidde. Radaren høres alltid dobbelt så langt unna som den ser. */
    exposureRange: 48,
    /** En runde tar ett minutt, to sekunder på klokka ved 1×. */
    degreesPerSecond: 6,
  },

  listening: {
    /** Standardavvik og største feil i en peiling. */
    errorSd: 3,
    errorMax: 7,
    /** Så lenge mellom hver linje som blir stående. Den nyeste oppdateres hele tiden. */
    logSeconds: 300,
    keepSeconds: 2700,
    /** Etter så lang stillhet regnes neste signal som nytt. */
    silenceSeconds: 600,
  },

  /** Rutenettet er 360 nm langt og bredt. */
  grid: {
    cellSize: 15,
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
    /** Så mange skip plukket opp av radar, og så mange meldinger fra fienden, husker loggen. */
    logged: 6,
  },

  /** Radioen til fienden. */
  codes: {
    /** Tid mellom rutinemeldingene. */
    patrolSeconds: 480,
    /** Under jakt melder skipene som jakter, oftere. */
    huntSeconds: 300,
    /** Litt over en radarrunde. Så lenge etter siste syn sier et skip ikke at det leter. */
    inSightSeconds: 90,
    /** Rutinemeldingen utgår hvis noen har sagt noe så nylig. */
    quietSeconds: 150,
    /** Så lenge går det før det samme kan sies igjen. */
    repeatSeconds: 240,
    /** Hvor ofte senderen sier hvor den er. 1 er hver gang, 2 er hver andre. Rutinemeldinger sier det aldri. */
    tellsPosition: { tracked: 1, respond: 1, search: 2, lost: 1, investigate: 1, clear: 1 },
  },

  infrared: {
    vesselRange: 16,
    fieldOfView: 60,
    /** Etter så lenge ute av syne varsles en kilde som ny. */
    forgetSeconds: 450,
  },

  missiles: {
    /** Så mange følger med oppgraderingen. */
    startStock: 3,
    /** Så mange får skipet på hvert nytt depot etter det. */
    depotStock: 1,
    speed: 360,
    /** Søkeren slås på etter en avstand spilleren velger. */
    minSeekFrom: 4,
    maxSeekFrom: 40,
    seekStep: 2,
    startSeekFrom: 20,
    /** Drivstoffet rekker så langt etter at søket er begynt. */
    seekLength: 6,
    /** Med låst mål går det litt lenger. */
    lockedLength: 10,
    seekerRange: 6,
    seekerField: 90,
    turnPerSecond: 10,
    hitRange: 0.6,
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
    speed: 1800,
    range: 6,
    /** Så nær må en granat passere for å treffe. */
    hitRange: 0.1,
    /** Ett sekund på klokka ved 1×. */
    reloadSeconds: 30,
  },

  drones: {
    count: 2,
    speed: 240,
    minDistance: 4,
    /** En tredel av rutenettet. */
    maxDistance: 120,
    distanceStep: 4,
    startDistance: 40,
    /** Så lenge blir en drone ved målet før den flyr hjem. */
    waitSeconds: 300,
    sightRange: 6,
    /** Så nær det fremmede skipet blir den skutt ned. */
    dangerRange: 3,
  },

  /** Missilene til det fremmede skipet, og forsvaret mot dem. */
  threats: {
    /** Per skip. */
    stock: 1,
    /** Det må ha jaktet så lenge før det skyter. Et kort radarsøk er derfor trygt. */
    aimSeconds: 150,
    reloadSeconds: 600,
    guessMin: 12,
    guessMax: 32,
    /** Tregere enn spillerens missiler, så det er tid til å svare. */
    speed: 280,
    seekerRange: 8,
    seekerField: 90,
    seekLength: 10,
    lockedLength: 12,
    turnPerSecond: 8,
    hitRange: 0.2,
    /** Så nær eksplosjonen tar skipet skade. */
    blastRange: 0.6,
    /** Spilleren ser et missil på denne avstanden uten andre sensorer. */
    sightRange: 4,
    decoys: 3,
    decoyChance: 0.8,
    decoySeconds: 90,
    /** Høyeste fart når skipet er skadet. Litt over jaktfarten, så det fortsatt går an å stikke av. */
    damagedSpeed: 60,
  },

  /** De fremmede skipene. De svinger som spilleren, men har svakere radar. */
  stranger: {
    patrolSpeed: 36,
    /** Lavere enn full fart for spilleren, så det går an å stikke av. */
    huntSpeed: 56,
    /** Ett skip i hvert område, fra syd til nord: depotene, midten og toppen. Målt i y. */
    areas: [
      { from: 0, to: 180 },
      { from: -90, to: 0 },
      { from: -180, to: -90 },
    ],
    /** Så langt fra stedene det vokter, kan patruljepunktene ligge. */
    patrolRadius: 25,
    /** Så nær må det komme for å regne seg som framme. */
    arriveRange: 1,
    /** Det sørligste starter ikke lenger sør enn dette, så spilleren får tid på seg. */
    startNorthOf: 30,
    /** Kortere enn spillerens radar, som derfor er det som oftest avslører spilleren. */
    radarRange: 10,
    /** Så langt ser radaren en drone. */
    droneRange: 8,
    radarOnSeconds: 600,
    radarOffSeconds: 300,
    /** En peiling gir ikke avstand, så det flyr så langt før det gir opp. */
    chaseBearing: 20,
    /** Så langt tilbake langs kursen til en drone leter patruljen. */
    droneSearch: 30,
    /** Etter så lenge uten nye spor går det tilbake til patruljen. */
    memorySeconds: 1200,
    /** Den som undersøker en drone, kan ha langt å fly, og får derfor lenger tid. */
    droneMemorySeconds: 7200,
    /** Skipene ser hverandre på denne avstanden uten radar. */
    sightRange: 6,
    catchRange: 1.4,
    /** Så mange granater tåler det. Ett missil er nok. */
    hull: 10,
    /** Færre salver enn spilleren, så en skuddveksling kan vinnes. */
    salvos: 4,
  },
} as const;
