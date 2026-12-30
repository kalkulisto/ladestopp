import { expect, it } from 'vitest'
import { SEARCH } from '../config/vehicle'
import { DEMO_START, findDemoStations } from '../services/mock'
import { findNearby } from './nearby'

it('liefert die nächsten Säulen nach Entfernung sortiert', async () => {
  const items = await findNearby(DEMO_START, findDemoStations)
  const distances = items.map((i) => i.distanceKm)
  expect(items.length).toBeGreaterThan(1)
  expect(items.length).toBeLessThanOrEqual(SEARCH.nearbyCount)
  expect(distances).toEqual([...distances].sort((a, b) => a - b))
  expect(Math.max(...distances)).toBeLessThanOrEqual(SEARCH.nearbyKm)
})
