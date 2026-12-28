import type { LatLng, Route } from '../types'

const RAD = Math.PI / 180

export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = (b.lat - a.lat) * RAD
  const dLng = (b.lng - a.lng) * RAD
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

/** Route mit Streckenkilometern je Stützpunkt, skaliert auf die Länge laut Routing-Dienst. */
export class MeasuredRoute {
  readonly km: number[] = [0]
  readonly points: LatLng[]
  readonly length: number

  constructor(route: Route) {
    this.points = route.points
    for (let i = 1; i < route.points.length; i++) {
      this.km.push(this.km[i - 1] + haversineKm(route.points[i - 1], route.points[i]))
    }
    const raw = this.km[this.km.length - 1]
    const scale = raw > 0 ? route.distanceKm / raw : 1
    this.km = this.km.map((k) => k * scale)
    this.length = route.distanceKm
  }

  pointAt(km: number): LatLng {
    if (km <= 0) return this.points[0]
    const i = this.km.findIndex((k) => k >= km)
    if (i < 1) return this.points[this.points.length - 1]
    const span = this.km[i] - this.km[i - 1]
    const t = span > 0 ? (km - this.km[i - 1]) / span : 0
    const a = this.points[i - 1]
    const b = this.points[i]
    return { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t }
  }

  /** Nächster Punkt der Route zu `p`, beschränkt auf den Abschnitt fromKm bis toKm. */
  nearest(p: LatLng, fromKm: number, toKm: number): { km: number; distanceKm: number } {
    const kx = Math.cos(p.lat * RAD)
    let best = { km: fromKm, distanceKm: Infinity }
    for (let i = 1; i < this.points.length; i++) {
      if (this.km[i] < fromKm || this.km[i - 1] > toKm) continue
      const a = this.points[i - 1]
      const b = this.points[i]
      const dx = (b.lng - a.lng) * kx
      const dy = b.lat - a.lat
      const len2 = dx * dx + dy * dy
      const t = len2
        ? Math.min(1, Math.max(0, ((p.lng - a.lng) * kx * dx + (p.lat - a.lat) * dy) / len2))
        : 0
      const d = haversineKm(p, { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t })
      if (d < best.distanceKm) {
        best = { km: this.km[i - 1] + (this.km[i] - this.km[i - 1]) * t, distanceKm: d }
      }
    }
    return best
  }
}
