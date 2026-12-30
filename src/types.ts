export interface LatLng {
  lat: number
  lng: number
}

export interface Place extends LatLng {
  label: string
}

export interface Route {
  points: LatLng[]
  distanceKm: number
  durationMin: number
}

export interface Station extends LatLng {
  id: string
  name: string
  operator: string
  address: string
  /** Höchste gemeldete CCS-Leistung am Standort */
  powerKw: number
  /** Anzahl der CCS-Anschlüsse, falls bekannt */
  connectors?: number
  /** Bekannter Anbieter aus BRANDS */
  brand?: string
  /** Hinweis, der vor der Anfahrt geprüft werden sollte */
  note?: string
}

export interface TripParams {
  startSoc: number
  minSoc: number
  /** Akkustand, der am Ziel mindestens übrig sein soll */
  minArrivalSoc: number
  chargeToSoc: number
  /** kWh/100 km */
  consumption: number
  /** Nur Säulen mit höchstens SEARCH.nearDetourKm Umweg */
  nearOnly: boolean
  /** Bevorzugte Anbieter, leer = alle gleichwertig */
  brands: string[]
}

export interface Candidate {
  station: Station
  /** Position auf der Route, an der zur Säule abgebogen wird */
  routeKm: number
  /** Geschätzter Umweg, hin und zurück */
  detourKm: number
  arrivalSoc: number
}

export interface ChargeStop {
  candidates: Candidate[]
  selected: Candidate
  /**
   * Gesetzt, wenn nicht alle Wünsche erfüllbar waren:
   * detour = bevorzugter Anbieter, aber zu großer Umweg, operator = kein bevorzugter Anbieter erreichbar
   */
  compromise?: 'detour' | 'operator'
  /** Laden am Startort, weil der Akku nicht bis zur ersten Säule auf der Strecke reicht */
  beforeStart: boolean
  /** Akkustand, mit dem der nächste Stopp mit minSoc oder das Ziel mit minArrivalSoc erreicht wird */
  requiredSoc: number
  /** Akkustand, mit dem hier weitergefahren wird */
  chargeToSoc: number
  /** Gesetzt, wenn höheres Laden an diesem Stopp mindestens einen späteren Stopp einspart */
  skip?: { chargeToSoc: number; savedStops: number; arrivalSoc: number }
}

/** Festlegung für einen Stopp, in Reihenfolge der Stopps */
export interface StopChoice {
  stationId: string
  /** Abweichend von TripParams.chargeToSoc */
  chargeToSoc?: number
}

export interface TripPlan {
  stops: ChargeStop[]
  arrivalSoc: number
  /** Akkuverlauf über die Strecke, für das Diagramm */
  profile: { km: number; soc: number }[]
}

/** Säulen im Umkreis, ohne Angabe SEARCH.radiusKm */
export type StationFinder = (center: LatLng, radiusKm?: number) => Promise<Station[]>
