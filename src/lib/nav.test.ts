import { expect, it } from 'vitest'
import { googleMapsRouteUrl, googleMapsUrl } from './nav'

it('startet zu einer Säule direkt die Zielführung', () => {
  const url = new URL(googleMapsUrl({ lat: 51.1, lng: 7.6 }))
  expect(url.searchParams.get('destination')).toBe('51.1,7.6')
  expect(url.searchParams.get('dir_action')).toBe('navigate')
})

it('übergibt alle Stopps in Reihenfolge als Zwischenziele', () => {
  const raw = googleMapsRouteUrl([{ lat: 51.1, lng: 7.6 }, { lat: 51.8, lng: 8 }], { lat: 51.95, lng: 7.99 })
  const url = new URL(raw)
  expect(raw).toContain('%7C')
  expect(url.searchParams.get('waypoints')).toBe('51.1,7.6|51.8,8')
  expect(url.searchParams.get('destination')).toBe('51.95,7.99')
  expect(url.searchParams.has('origin')).toBe(false)
})
