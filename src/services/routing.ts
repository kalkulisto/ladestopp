import type { LatLng, Route } from '../types'
import { fetchJson, ServiceError } from './http'

type Line = { coordinates: number[][] }

const toPoints = (line: Line): LatLng[] => line.coordinates.map(([lng, lat]) => ({ lat, lng }))

/** Mit Schlüssel über OpenRouteService, sonst über den OSRM-Demoserver (nur für private Nutzung, ohne Garantie). */
export function fetchRoute(from: LatLng, to: LatLng, orsKey: string): Promise<Route> {
  return orsKey ? viaOrs(from, to, orsKey) : viaOsrm(from, to)
}

async function viaOrs(from: LatLng, to: LatLng, key: string): Promise<Route> {
  const data = await fetchJson<{
    features: { geometry: Line; properties: { summary: { distance?: number; duration?: number } } }[]
  }>('OpenRouteService', 'https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson', {
    method: 'POST',
    headers: { Authorization: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ coordinates: [[from.lng, from.lat], [to.lng, to.lat]], instructions: false }),
  })
  const hit = data.features?.[0]
  if (!hit) throw new ServiceError('Zwischen Start und Ziel wurde keine Route gefunden.')
  const { distance = 0, duration = 0 } = hit.properties.summary
  return { points: toPoints(hit.geometry), distanceKm: distance / 1000, durationMin: duration / 60 }
}

async function viaOsrm(from: LatLng, to: LatLng): Promise<Route> {
  const data = await fetchJson<{ routes: { geometry: Line; distance: number; duration: number }[] }>(
    'Der Routendienst (OSRM)',
    `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`,
  )
  const hit = data.routes?.[0]
  if (!hit) throw new ServiceError('Zwischen Start und Ziel wurde keine Route gefunden.')
  return { points: toPoints(hit.geometry), distanceKm: hit.distance / 1000, durationMin: hit.duration / 60 }
}
