/** Fest hinterlegtes Fahrzeugprofil. Alle fahrzeugbezogenen Werte stehen nur hier. */
export const VEHICLE = {
  name: 'Ioniq Elektro vFL, 28 kWh',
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

/**
 * Wählbare Anbieter. Abgleich über den Betreibernamen, weil derselbe Anbieter mehrere Schreibweisen hat.
 * Die Auswahl zeigt nur Anbieter, die im Register vorkommen.
 */
export const BRANDS = [
  { label: 'EnBW', pattern: /enbw/i },
  { label: 'Tesla', pattern: /tesla/i },
  { label: 'EWE Go', pattern: /\bewe\b/i },
  { label: 'Aral pulse', pattern: /\baral\b|\bbp europa\b/i },
  { label: 'IONITY', pattern: /ionity/i },
  { label: 'Fastned', pattern: /fastned/i },
  { label: 'Allego', pattern: /allego/i },
  { label: 'Shell', pattern: /\bshell\b/i },
  { label: 'E.ON', pattern: /\be\.on\b/i },
  { label: 'Pfalzwerke', pattern: /pfalzwerke/i },
  { label: 'Mer', pattern: /\bmer\b/i },
  { label: 'TotalEnergies', pattern: /total\s?energies/i },
  { label: 'ALDI', pattern: /\baldi\b/i },
  { label: 'Lidl', pattern: /\blidl\b/i },
  { label: 'Kaufland', pattern: /kaufland/i },
]

export const brandOf = (name: string): string | undefined => BRANDS.find((b) => b.pattern.test(name))?.label

export const TESLA_NOTE = 'Vorher in der Tesla-App prüfen, ob der Standort für andere Marken offen ist.'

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
  brands: ['EnBW', 'Tesla', 'EWE Go'],
}
