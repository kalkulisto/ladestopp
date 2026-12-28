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
  ['EnBW (D)', 'EnBW', true],
  ['Tesla (Tesla-only charging)', 'Tesla', true],
  ['EWE', 'EWE Go', true],
  ['EWE Go GmbH', 'EWE Go', true],
  ['Allego BV', 'Allego BV', false],
  ['Jewel Energy', 'Jewel Energy', false],
])('ordnet %s zu', (title, operator, preferred) => {
  expect(toStation(poi(title, 150))).toMatchObject({ operator, preferred })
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
  expect(toStation(p)).toMatchObject({ operator: 'EnBW', preferred: true })
})
