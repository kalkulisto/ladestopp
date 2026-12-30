import { SEARCH } from '../config/vehicle'
import type { LatLng, Station, StationFinder } from '../types'
import { haversineKm } from './geo'

export interface NearbyStation {
  station: Station
  /** Luftlinie */
  distanceKm: number
}

/** Die nächsten Schnelllader rund um einen Ort, alle Anbieter, nach Entfernung sortiert */
export async function findNearby(center: LatLng, findStations: StationFinder): Promise<NearbyStation[]> {
  const stations = await findStations(center, SEARCH.nearbyKm)
  return stations
    .map((station) => ({ station, distanceKm: haversineKm(center, station) }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, SEARCH.nearbyCount)
}
