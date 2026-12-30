import { PREFERRED_OPERATORS, SEARCH, VEHICLE } from '../config/vehicle'
import type { LatLng, Station, StationFinder } from '../types'
import { fetchJson } from './http'

/** Referenz-ID von Open Charge Map für CCS (Typ 2) */
const CCS_TYPE_2 = 33

/** Ausschnitt der Open-Charge-Map-Antwort. Alle Felder können fehlen. */
export interface OcmPoi {
  ID: number
  OperatorInfo?: { Title?: string | null } | null
  StatusType?: { IsOperational?: boolean | null } | null
  AddressInfo?: {
    Title?: string | null
    AddressLine1?: string | null
    Postcode?: string | null
    Town?: string | null
    Latitude: number
    Longitude: number
  } | null
  Connections?:
    | {
        ConnectionTypeID?: number | null
        PowerKW?: number | null
        Quantity?: number | null
        StatusType?: { IsOperational?: boolean | null } | null
      }[]
    | null
}

/** Wandelt einen Eintrag um. null, wenn er defekt gemeldet ist oder keinen CCS-Anschluss mit genug Leistung hat. */
export function toStation(poi: OcmPoi): Station | null {
  const address = poi.AddressInfo
  if (!address || poi.StatusType?.IsOperational === false) return null
  const ccs = (poi.Connections ?? []).filter(
    (c) =>
      c.ConnectionTypeID === CCS_TYPE_2 &&
      (c.PowerKW ?? 0) >= VEHICLE.minStationKw &&
      c.StatusType?.IsOperational !== false,
  )
  if (!ccs.length) return null

  const name = address.Title?.trim() || 'Ladestation'
  const rawOperator = poi.OperatorInfo?.Title?.trim() ?? ''
  // Fehlt der Betreiber, steht er oft im Standortnamen.
  const known = !rawOperator || /unknown/i.test(rawOperator) ? name : rawOperator
  const match = PREFERRED_OPERATORS.find((o) => o.pattern.test(known))
  const counts = ccs.map((c) => c.Quantity ?? 0)

  return {
    id: String(poi.ID),
    name,
    operator: match?.label ?? (known === name ? 'Anbieter unbekannt' : rawOperator),
    address: [address.AddressLine1, [address.Postcode, address.Town].filter(Boolean).join(' ')]
      .filter(Boolean)
      .join(', '),
    lat: address.Latitude,
    lng: address.Longitude,
    powerKw: Math.max(...ccs.map((c) => c.PowerKW ?? 0)),
    connectors: counts.every((n) => n > 0) ? counts.reduce((a, b) => a + b, 0) : undefined,
    preferred: Boolean(match),
    note: match?.label === 'Tesla' ? 'Vorher in der Tesla-App prüfen, ob der Standort für andere Marken offen ist.' : undefined,
  }
}

/** Umkreissuche. Ergebnisse bleiben für die Sitzung im Speicher, das schont das Kontingent. */
export function createOcmFinder(key: string): StationFinder {
  const cache = new Map<string, Promise<Station[]>>()
  return (center: LatLng, radiusKm = SEARCH.radiusKm) => {
    const id = `${center.lat.toFixed(3)},${center.lng.toFixed(3)},${radiusKm}`
    const cached = cache.get(id)
    if (cached) return cached
    const query = new URLSearchParams({
      key,
      output: 'json',
      latitude: String(center.lat),
      longitude: String(center.lng),
      distance: String(radiusKm),
      distanceunit: 'km',
      connectiontypeid: String(CCS_TYPE_2),
      maxresults: '100',
    })
    const request = fetchJson<OcmPoi[]>('Open Charge Map', `https://api.openchargemap.io/v3/poi/?${query}`).then(
      (pois) => pois.map(toStation).filter((s): s is Station => s !== null),
    )
    request.catch(() => cache.delete(id))
    cache.set(id, request)
    return request
  }
}
