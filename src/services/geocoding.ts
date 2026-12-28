import type { Place } from '../types'
import { fetchJson, ServiceError } from './http'

interface GeocodeResponse {
  features: {
    geometry: { coordinates: [number, number] }
    properties: { label?: string; name?: string; street?: string; housenumber?: string; city?: string; state?: string }
  }[]
}

/** Mit ORS-Schlüssel über HeiGIT (Pelias), sonst über Photon ohne Schlüssel. */
export async function geocode(text: string, orsKey: string): Promise<Place> {
  const query = new URLSearchParams(
    orsKey ? { api_key: orsKey, text, size: '1', lang: 'de' } : { q: text, limit: '1', lang: 'de' },
  )
  const data = orsKey
    ? await fetchJson<GeocodeResponse>('OpenRouteService', `https://api.heigit.org/pelias/v1/search?${query}`)
    : await fetchJson<GeocodeResponse>('Die Adresssuche (Photon)', `https://photon.komoot.io/api/?${query}`)
  const hit = data.features?.[0]
  if (!hit) throw new ServiceError(`„${text}“ wurde nicht gefunden. Gib den Ort genauer an, z. B. mit Postleitzahl.`)
  const [lng, lat] = hit.geometry.coordinates
  const p = hit.properties
  const street = [p.street, p.housenumber].filter(Boolean).join(' ')
  const label = p.label ?? [...new Set([p.name, street, p.city ?? (p.name ? undefined : p.state)].filter(Boolean))].join(', ')
  return { lat, lng, label: label || text }
}

export function currentPosition(): Promise<Place> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new ServiceError('Dieser Browser kann den Standort nicht bestimmen.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, label: 'Mein Standort' }),
      () => reject(new ServiceError('Standort nicht verfügbar. Erlaube den Zugriff oder gib den Start ein.')),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    )
  })
}
