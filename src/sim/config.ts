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
} as const;
