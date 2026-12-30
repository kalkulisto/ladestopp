import { SEARCH } from '../config/vehicle'
import { haversineKm, MeasuredRoute } from '../lib/geo'
import type { Place, Route, StationFinder } from '../types'
import { toStation, type OcmPoi } from './chargers'

/** Grobe Stützpunkte Köln–Hamburg (A1), damit die App ohne Schlüssel und ohne Internet läuft. */
const LINE: [number, number][] = [
  [50.938, 6.96], [51.03, 7.0], [51.1, 7.1], [51.17, 7.22], [51.29, 7.25], [51.36, 7.5], [51.42, 7.53],
  [51.53, 7.64], [51.57, 7.69], [51.66, 7.73], [51.79, 7.64], [51.92, 7.57], [52.0, 7.57], [52.1, 7.66],
  [52.14, 7.75], [52.2, 7.87], [52.28, 7.92], [52.41, 7.97], [52.51, 8.08], [52.58, 8.12], [52.67, 8.22],
  [52.83, 8.22], [52.9, 8.22], [52.93, 8.42], [52.97, 8.61], [53.01, 8.75], [53.04, 8.96], [53.1, 9.16],
  [53.2, 9.37], [53.28, 9.51], [53.31, 9.65], [53.36, 9.73], [53.38, 9.86], [53.39, 10.05], [53.53, 10.02],
  [53.551, 9.994],
]

export const DEMO_START: Place = { lat: 50.938, lng: 6.96, label: 'Köln' }
export const DEMO_DESTINATION: Place = { lat: 53.551, lng: 9.994, label: 'Hamburg' }

export const DEMO_ROUTE: Route = {
  points: LINE.map(([lat, lng]) => ({ lat, lng })),
  distanceKm: 425,
  durationMin: 265,
}

const OPERATORS = [
  { title: 'EnBW (D)', kw: 300 },
  { title: 'Beispielstrom', kw: 150 },
  { title: 'Tesla', kw: 250 },
  { title: 'EnBW (D)', kw: 50 }, // zu schwach, muss herausgefiltert werden
  { title: 'EWE', kw: 150 },
]

/** Erfundene Stationen im Format von Open Charge Map, damit Umwandlung und Filter mitgetestet werden. */
const DEMO_POIS: OcmPoi[] = (() => {
  const route = new MeasuredRoute(DEMO_ROUTE)
  return Array.from({ length: 105 }, (_, i) => {
    const km = 6 + i * 4
    const { title, kw } = OPERATORS[i % OPERATORS.length]
    const p = route.pointAt(km)
    return {
      ID: 9_000_000 + i,
      OperatorInfo: { Title: title },
      StatusType: { IsOperational: true },
      AddressInfo: {
        Title: `Beispielstandort ${title.replace(' (D)', '')}`,
        AddressLine1: `Erfunden, nahe Kilometer ${km}`,
        Latitude: p.lat + ((i % 3) - 1) * 0.006,
        Longitude: p.lng + (0.004 + (i % 4) * 0.007),
      },
      Connections: [{ ConnectionTypeID: 33, PowerKW: kw, Quantity: 2 + (i % 4) * 2 }],
    }
  })
})()

export const findDemoStations: StationFinder = async (center, radiusKm = SEARCH.radiusKm) =>
  DEMO_POIS.filter(
    (p) =>
      haversineKm(center, { lat: p.AddressInfo!.Latitude, lng: p.AddressInfo!.Longitude }) <= radiusKm,
  )
    .map(toStation)
    .filter((s) => s !== null)
