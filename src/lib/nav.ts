import type { LatLng } from '../types'

export const isApple = (): boolean =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1)

/** Ohne `origin` startet Google Maps am aktuellen Standort, mit `navigate` direkt in der Zielführung. */
export const googleMapsUrl = ({ lat, lng }: LatLng): string =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving&dir_action=navigate`

/** Mehr Zwischenziele nimmt die Google-Maps-App nicht an. */
export const MAX_WAYPOINTS = 9

/**
 * Ziel mit allen Ladestopps als Zwischenzielen.
 * Bewusst ohne `dir_action=navigate`: Google dokumentiert die Kombination mit Zwischenzielen nicht,
 * und ein stillschweigend übersprungener Ladestopp wäre gefährlich. So sieht man die Stopps vor dem Start.
 */
export function googleMapsRouteUrl(stops: LatLng[], destination: LatLng): string {
  const at = ({ lat, lng }: LatLng) => `${lat},${lng}`
  const query = new URLSearchParams({
    api: '1',
    destination: at(destination),
    waypoints: stops.map(at).join('|'),
    travelmode: 'driving',
  })
  return `https://www.google.com/maps/dir/?${query}`
}

export const appleMapsUrl = ({ lat, lng }: LatLng): string =>
  `https://maps.apple.com/?daddr=${lat},${lng}&dirflg=d`
