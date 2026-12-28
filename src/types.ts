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
  preferred: boolean
  /** Hinweis, der vor der Anfahrt geprüft werden sollte */
  note?: string
}

export interface TripParams {
  startSoc: number
  minSoc: number
  chargeToSoc: number
  /** kWh/100 km */
  consumption: number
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
  /** true, wenn kein bevorzugter Anbieter gefunden wurde */
  fallback: boolean
  /** Akkustand, mit dem der nächste Stopp oder das Ziel mit minSoc erreicht wird */
  requiredSoc: number
}

export interface TripPlan {
  stops: ChargeStop[]
  arrivalSoc: number
  /** Akkuverlauf über die Strecke, für das Diagramm */
  profile: { km: number; soc: number }[]
}

export type StationFinder = (center: LatLng) => Promise<Station[]>
