/** Tallene som styrer hvordan skipet oppfører seg. Fart er i knop og vinkler i grader. */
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
} as const;
