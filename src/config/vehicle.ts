/** Fest hinterlegtes Fahrzeugprofil. Alle fahrzeugbezogenen Werte stehen nur hier. */
export const VEHICLE = {
  name: 'Ioniq Elektro, 28 kWh',
  batteryKwh: 28,
  minStationKw: 100,
  /** Höher lädt der Ioniq am Schnelllader nicht. */
  maxDcSoc: 94,
  consumptionPresets: [
    { label: 'Normal', value: 15 },
    { label: 'Kühl', value: 18 },
    { label: 'Winter', value: 21 },
  ],
} as const

/** Abgleich über den Betreibernamen, weil derselbe Anbieter mehrere Schreibweisen hat. */
export const PREFERRED_OPERATORS = [
  { label: 'EnBW', pattern: /enbw/i },
  { label: 'Tesla', pattern: /tesla/i },
  { label: 'EWE Go', pattern: /\bewe\b/i },
]

export const SEARCH = {
  radiusKm: 5,
  /** Ohne Treffer rückt die Suche um diese Strecke Richtung Start. */
  stepBackKm: 8,
  maxSteps: 7,
  /** Größter Umweg (hin und zurück) mit „Nur autobahnnah“ */
  nearDetourKm: 3,
  /** So weit darf eine Säule vom Start entfernt sein, wenn vor der Abfahrt geladen werden muss */
  beforeStartKm: 15,
  /** „Schnelllader in der Nähe“ */
  nearbyKm: 25,
  nearbyCount: 10,
  maxCandidates: 4,
  maxStops: 15,
}

export const DEFAULT_PARAMS = {
  startSoc: 80,
  minSoc: 15,
  minArrivalSoc: 15,
  chargeToSoc: 80,
  consumption: 15,
  nearOnly: true,
}
