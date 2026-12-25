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
    /** Kortere enn `depots.minStep`, så ingenting synes fra startpunktet. */
    range: 12,
    /** Radaren kan høres mye lenger unna enn den selv ser. */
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
  },
} as const;
