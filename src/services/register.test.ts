import { expect, it, vi } from 'vitest'
// @ts-expect-error Reines JavaScript, läuft auch in der GitHub Action
import { toSites } from '../../scripts/register.mjs'
import { createRegisterFinder, siteToStation } from './register'

const HEADER =
  'Ladeeinrichtungs-ID;Betreiber;Anzeigename (Karte);Status;Straße;Hausnummer;Postleitzahl;Ort;Breitengrad;Längengrad;Standortbezeichnung;Steckertypen1;Nennleistung Stecker1;Steckertypen2;Nennleistung Stecker2'
const csv = (...rows: string[]) => ['Ladesäulenregister;;', 'Stand: heute', HEADER, ...rows].join('\r\n')
const CCS = 'DC Fahrzeugkupplung Typ Combo 2 (CCS)'
const row = (o: { op?: string; status?: string; lat?: string; kw?: string; plug?: string } = {}) =>
  `1;${o.op ?? 'EnBW mobility+ AG und Co.KG'};;${o.status ?? 'In Betrieb'};Am Weg;1;58540;Meinerzhagen;${o.lat ?? '51,1100'};7,6400;"Park; Nord";${o.plug ?? CCS};${o.kw ?? '300'};AC Typ 2 Steckdose;22`

it('fasst Säulen am selben Standort zusammen und liest Dezimalkommas', () => {
  const sites = toSites(csv(row(), row({ kw: '150' })))
  expect(sites).toEqual([
    [51.11, 7.64, 'EnBW mobility+ AG und Co.KG', ['Park; Nord', 'Am Weg 1, 58540 Meinerzhagen'], 300, 2, 'EnBW mobility+ AG und Co.KG'],
  ])
  expect(siteToStation(sites[0])).toMatchObject({ operator: 'EnBW', preferred: true, connectors: 2 })
})

it('fasst auch Säulen zusammen, die an einer Rundungsgrenze liegen', () => {
  // Grevenbrede 12 in Beckum: rund 80 m auseinander
  expect(toSites(csv(row({ lat: '51,77418' }), row({ lat: '51,77444' })))).toHaveLength(1)
  expect(toSites(csv(row({ lat: '51,7740' }), row({ lat: '51,7770' })))).toHaveLength(2)
})

it('blendet interne Kennungen und die Hausnummer 0 aus', () => {
  const raw = csv(row()).replace('"Park; Nord"', '007250S01').replace('Am Weg;1;', 'An der A45;0;')
  expect(toSites(raw)[0][3]).toEqual(['', 'An der A45, 58540 Meinerzhagen'])
  expect(toSites(csv(row()).replace('"Park; Nord"', 'Rasthof 2'))[0][3][0]).toBe('Rasthof 2')
})

it('verwirft AC, zu schwache und stillgelegte Säulen', () => {
  expect(toSites(csv(row({ kw: '50' }), row({ plug: 'AC Typ 2 Steckdose' }), row({ status: 'Außer Betrieb' })))).toEqual([])
})

it('bricht bei geändertem Format ab', () => {
  expect(() => toSites('a;b\n1;2')).toThrow(/Kopfzeile/)
  expect(() => toSites(csv(row()).replace('Straße', 'Str'))).toThrow(/Straße/)
})

it('fragt die Auslandsquelle nur weit weg von deutschen Säulen', async () => {
  const station = siteToStation(toSites(csv(row()))[0])
  const abroad = vi.fn(async () => [])
  const find = createRegisterFinder([station], abroad)
  expect(await find({ lat: 51.11, lng: 7.64 })).toHaveLength(1)
  expect(await find({ lat: 51.2, lng: 7.64 })).toHaveLength(0)
  expect(abroad).not.toHaveBeenCalled()
  await find({ lat: 52.4, lng: 4.9 })
  expect(abroad).toHaveBeenCalledOnce()
})
