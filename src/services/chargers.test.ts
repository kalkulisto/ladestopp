import { expect, it } from 'vitest'
import { toStation, type OcmPoi } from './chargers'

const poi = (title: string | null, kw: number | null, extra: Partial<OcmPoi> = {}): OcmPoi => ({
  ID: 1,
  OperatorInfo: title === null ? null : { Title: title },
  AddressInfo: { Title: 'Rasthof', Latitude: 51, Longitude: 7 },
  Connections: [{ ConnectionTypeID: 33, PowerKW: kw }],
  ...extra,
})

it.each([
  ['EnBW (D)', 'EnBW', 'EnBW'],
  ['Tesla (Tesla-only charging)', 'Tesla', 'Tesla'],
  ['EWE', 'EWE Go', 'EWE Go'],
  ['EWE Go GmbH', 'EWE Go', 'EWE Go'],
  ['Allego BV', 'Allego', 'Allego'],
  ['E.ON Drive Infrastructure GmbH', 'E.ON', 'E.ON'],
  ['BP Europa SE - Aral pulse', 'Aral pulse', 'Aral pulse'],
  ['Jewel Energy', 'Jewel Energy', undefined],
  ['Sommer Energie', 'Sommer Energie', undefined],
])('ordnet %s zu', (title, operator, brand) => {
  const station = toStation(poi(title, 150))
  expect(station?.operator).toBe(operator)
  expect(station?.brand).toBe(brand)
})

it('verlangt CCS mit mindestens 100 kW', () => {
  expect(toStation(poi('EnBW', 50))).toBeNull()
  expect(toStation(poi('EnBW', null))).toBeNull()
  expect(toStation(poi('EnBW', 150, { Connections: [{ ConnectionTypeID: 2, PowerKW: 150 }] }))).toBeNull()
})

it('verwirft als defekt gemeldete Standorte', () => {
  expect(toStation(poi('EnBW', 150, { StatusType: { IsOperational: false } }))).toBeNull()
})

it('liest einen fehlenden Betreiber aus dem Standortnamen', () => {
  const p = poi(null, 150)
  p.AddressInfo!.Title = 'EnBW Ladepark Kamen'
  expect(toStation(p)).toMatchObject({ operator: 'EnBW', brand: 'EnBW' })
})
