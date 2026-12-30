import { describe, expect, it } from 'vitest'
import { DEFAULT_PARAMS } from '../config/vehicle'
import { DEMO_ROUTE, findDemoStations } from '../services/mock'
import type { Route, Station } from '../types'
import { planTrip } from './planner'

/** Gerade Strecke nach Norden, 1° Breite ≈ 111,2 km */
const straight = (km: number): Route => ({
  points: [{ lat: 50, lng: 7 }, { lat: 50 + km / 111.195, lng: 7 }],
  distanceKm: km,
  durationMin: km,
})
const at = (km: number, extra: Partial<Station> = {}): Station => ({
  id: `s${km}`, name: 'S', operator: 'EnBW', address: '', powerKw: 150, brand: 'EnBW',
  lat: 50 + km / 111.195, lng: 7, ...extra,
})
/** Umkreissuche über feste Stationen */
const finder = (stations: Station[]) => async (c: { lat: number }, radiusKm = 5) =>
  stations.filter((s) => Math.abs(s.lat - c.lat) * 111.195 <= radiusKm)

describe('planTrip', () => {
  it('braucht bis zur Reichweite von 121 km keinen Stopp', async () => {
    const plan = await planTrip(straight(121), DEFAULT_PARAMS, finder([]))
    expect(plan.stops).toHaveLength(0)
    expect(plan.arrivalSoc).toBeCloseTo(15.2, 1)
  })

  it('verwirft Säulen hinter dem 15-%-Punkt', async () => {
    const plan = await planTrip(straight(200), DEFAULT_PARAMS, finder([at(118), at(124)]))
    expect(plan.stops[0].candidates.map((c) => c.station.id)).toEqual(['s118'])
    expect(plan.stops[0].selected.arrivalSoc).toBeCloseTo(80 - 118 / (28 / 15), 1)
  })

  it('geht zurück, bis ein bevorzugter Anbieter gefunden ist', async () => {
    const other = at(118, { brand: undefined })
    const plan = await planTrip(straight(200), DEFAULT_PARAMS, finder([other, at(100)]))
    expect(plan.stops[0].selected.station.id).toBe('s100')
    expect(plan.stops[0].compromise).toBeUndefined()
  })

  it('nimmt andere Anbieter nur als Notlösung und kennzeichnet sie', async () => {
    const plan = await planTrip(straight(200), DEFAULT_PARAMS, finder([at(118, { brand: undefined })]))
    expect(plan.stops[0].compromise).toBe('operator')
  })

  it('schlägt bei wenig Akku den Lader am Start vor und plant von dort weiter', async () => {
    // 20 %: bis 15 % nur 9 km, die erste Säule auf der Strecke liegt bei km 60
    const plan = await planTrip(straight(100), { ...DEFAULT_PARAMS, startSoc: 20 }, finder([at(0.5), at(60)]))
    expect(plan.stops.map((s) => [s.selected.station.id, s.beforeStart])).toEqual([['s0.5', true]])
    expect(plan.arrivalSoc).toBeGreaterThanOrEqual(15)
  })

  it('lädt auch dann zuerst am Start, wenn der Akku schon unter dem Mindestwert liegt', async () => {
    const plan = await planTrip(straight(200), { ...DEFAULT_PARAMS, startSoc: 10 }, finder([at(-1), at(100)]))
    expect(plan.stops.map((s) => s.selected.station.id)).toEqual(['s-1', 's100'])
    expect(plan.stops[0].selected.arrivalSoc).toBeGreaterThan(8)
  })

  it('schickt niemanden zu einer Säule, die er nicht mehr erreicht', async () => {
    await expect(planTrip(straight(200), { ...DEFAULT_PARAMS, startSoc: 5 }, finder([at(10)]))).rejects.toThrow(/kein passender Schnelllader/)
  })

  it('schlägt den Lader am Start nicht vor, wenn der Akku reicht', async () => {
    const plan = await planTrip(straight(200), DEFAULT_PARAMS, finder([at(0.5), at(110)]))
    expect(plan.stops.map((s) => s.selected.station.id)).toEqual(['s110'])
  })

  it('plant einen Stopp ein, wenn am Ziel mehr übrig bleiben soll', async () => {
    // 100 km ohne Stopp: Ankunft mit 26 %
    const find = finder([at(60), at(90)])
    expect((await planTrip(straight(100), DEFAULT_PARAMS, find)).stops).toHaveLength(0)
    const plan = await planTrip(straight(100), { ...DEFAULT_PARAMS, minArrivalSoc: 50 }, find)
    expect(plan.stops).toHaveLength(1)
    expect(plan.stops[0].selected.station.id).toBe('s90')
    // 10 km bis zum Ziel kosten 5,4 %
    expect(plan.stops[0].requiredSoc).toBeCloseTo(55.4, 1)
    expect(plan.arrivalSoc).toBeGreaterThanOrEqual(50)
  })

  it('lädt am letzten Stopp höher, wenn „Laden bis“ für das Ziel nicht reicht', async () => {
    // Von km 110 bis 170 kosten 32 %: mit 80 % kämen nur 48 % an.
    const plan = await planTrip(straight(170), { ...DEFAULT_PARAMS, minArrivalSoc: 50 }, finder([at(110)]))
    expect(plan.stops).toHaveLength(1)
    expect(plan.stops[0].chargeToSoc).toBe(85)
    expect(plan.arrivalSoc).toBeGreaterThanOrEqual(50)
    expect(plan.profile.map((p) => Math.round(p.soc))).toEqual([80, 21, 85, 53])
  })

  it('nennt die Ankunft ohne Stopp, wenn der Wunsch am Ziel nicht erfüllbar ist', async () => {
    await expect(planTrip(straight(100), { ...DEFAULT_PARAMS, minArrivalSoc: 50 }, finder([]))).rejects.toThrow(/Ohne Ladestopp kommst du mit 26 % an/)
  })

  it('erlaubt am Ziel weniger als am Stopp', async () => {
    const plan = await planTrip(straight(130), { ...DEFAULT_PARAMS, minArrivalSoc: 5 }, finder([]))
    expect(plan.stops).toHaveLength(0)
    expect(plan.arrivalSoc).toBeCloseTo(10.4, 1)
  })

  it('hält den Akkustand am Ziel auf der Demo-Strecke immer ein', async () => {
    for (const minArrivalSoc of [5, 30, 50, 70, 80]) {
      for (const consumption of [15, 21]) {
        const plan = await planTrip(DEMO_ROUTE, { ...DEFAULT_PARAMS, minArrivalSoc, consumption }, findDemoStations)
        expect(plan.arrivalSoc).toBeGreaterThanOrEqual(minArrivalSoc)
        for (const s of plan.stops) expect(s.chargeToSoc).toBeGreaterThanOrEqual(s.requiredSoc)
      }
    }
  })

  // 0,028° Länge sind auf 51° Breite rund 2 km, also gut 5 km Umweg hin und zurück.
  const aside = (km: number) => at(km, { lng: 7.028 })

  it('überspringt mit „Nur autobahnnah“ Säulen mit großem Umweg', async () => {
    const find = finder([aside(114), at(100)])
    const near = await planTrip(straight(200), DEFAULT_PARAMS, find)
    expect(near.stops[0].candidates.map((c) => c.station.id)).toEqual(['s100'])
    const all = await planTrip(straight(200), { ...DEFAULT_PARAMS, nearOnly: false }, find)
    expect(all.stops[0].selected.station.id).toBe('s114')
    expect(all.stops[0].selected.detourKm).toBeGreaterThan(3)
  })

  it('nimmt lieber einen Umweg zum bevorzugten Anbieter als gar keinen Stopp', async () => {
    const plan = await planTrip(straight(200), DEFAULT_PARAMS, finder([aside(114), at(100, { brand: undefined })]))
    expect(plan.stops[0].selected.station.id).toBe('s114')
    expect(plan.stops[0].compromise).toBe('detour')
  })

  it('richtet sich nach den gewählten Anbietern', async () => {
    const find = finder([at(118), at(110, { brand: 'IONITY' })])
    const pick = async (brands: string[]) => (await planTrip(straight(200), { ...DEFAULT_PARAMS, brands }, find)).stops[0]
    expect((await pick(['IONITY'])).selected.station.id).toBe('s110')
    // Ohne Auswahl zählen alle gleich, die weiteste erreichbare gewinnt.
    expect((await pick([])).selected.station.id).toBe('s118')
    expect((await pick([])).compromise).toBeUndefined()
    expect((await pick(['Fastned'])).compromise).toBe('operator')
  })

  it('meldet, wenn keine Säule erreichbar ist', async () => {
    await expect(planTrip(straight(200), DEFAULT_PARAMS, finder([]))).rejects.toThrow(/keine passende Säule/)
  })

  it('unterschreitet auf der Demo-Strecke nie den Mindest-Akkustand', async () => {
    for (const consumption of [15, 18, 21]) {
      const plan = await planTrip(DEMO_ROUTE, { ...DEFAULT_PARAMS, consumption }, findDemoStations)
      expect(plan.stops.length).toBeGreaterThanOrEqual(3)
      expect(Math.min(...plan.profile.map((p) => p.soc))).toBeGreaterThanOrEqual(15)
    }
  })

  it('nennt den Akkustand, der für die Weiterfahrt reicht', async () => {
    const plan = await planTrip(straight(130), DEFAULT_PARAMS, finder([at(118)]))
    // 12 km bis zum Ziel kosten 6,4 %, dazu 15 % Reserve
    expect(plan.stops[0].requiredSoc).toBeCloseTo(21.4, 1)
  })

  it('schlägt höheres Laden vor, wenn dadurch ein Stopp entfällt', async () => {
    // Von km 110 bis 240 sind es 130 km: mit 80 % zu weit, mit 85 % erreichbar.
    const find = finder([at(110), at(225)])
    const plan = await planTrip(straight(240), DEFAULT_PARAMS, find)
    expect(plan.stops).toHaveLength(2)
    expect(plan.stops[0].skip).toMatchObject({ chargeToSoc: 85, savedStops: 1 })
    const shorter = await planTrip(straight(240), DEFAULT_PARAMS, find, [{ stationId: 's110', chargeToSoc: 85 }])
    expect(shorter.stops).toHaveLength(1)
    expect(shorter.arrivalSoc).toBeCloseTo(plan.stops[0].skip!.arrivalSoc, 5)
    expect(shorter.arrivalSoc).toBeGreaterThanOrEqual(15)
  })

  it('schlägt nie mehr als 94 % vor', async () => {
    // Von km 110 bis 262 wären 96 % nötig.
    const plan = await planTrip(straight(262), DEFAULT_PARAMS, finder([at(110), at(225)]))
    expect(plan.stops).toHaveLength(2)
    expect(plan.stops[0].skip).toBeUndefined()
  })

  it('übernimmt eine andere Wahl und plant danach neu', async () => {
    const auto = await planTrip(DEMO_ROUTE, DEFAULT_PARAMS, findDemoStations)
    const other = auto.stops[0].candidates.find((c) => c !== auto.stops[0].selected)!
    const plan = await planTrip(DEMO_ROUTE, DEFAULT_PARAMS, findDemoStations, [{ stationId: other.station.id }])
    expect(plan.stops[0].selected.station.id).toBe(other.station.id)
  })
})
