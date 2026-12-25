/** Alle tall som styrer balansen. Avstand i km, tid i minutter, vinkler i radianer. */
export const CONFIG = {
  world: { width: 600, height: 800 },

  vessel: {
    speedKmPerMin: 0.5, // 30 km/t
    fuelCapacity: 100,
    fuelPerKm: 0.235,
    /** Grunnforbruk som også går når fartøyet ligger stille. */
    fuelPerMin: 0.6 / 60,
  },

  depots: {
    count: 3,
    /** Avstand fra forrige punkt i kjeden (start, depot 1, depot 2). */
    minStep: 170,
    maxStep: 260,
    minSeparation: 150,
    edgeMargin: 50,
    /** Så nær må fartøyet være for å se depotet og fylle drivstoff. */
    sightRange: 15,
  },

  signals: {
    receptionRange: 320,
    minInterval: 180,
    maxInterval: 320,
    /** Første sending kommer raskt, så spilleren slipper å vente. */
    maxFirstDelay: 90,
    /** Standardavvik og største feil i en peiling. */
    errorSd: (4 * Math.PI) / 180,
    errorMax: (9 * Math.PI) / 180,
  },
} as const;
